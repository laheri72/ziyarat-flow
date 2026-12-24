import { type Coord, type LngLat, greatCircle, haversineKm } from "@/planner/lib/geo";
import type { AirportChoice, Part, PlannedStage, StageMode, TrainChoice } from "@/planner/lib/stage";
import { ESTIMATE, type TravelMode, flightMinutes as flightMin, formatDuration } from "@/planner/lib/travel";
import { type Airport, airportByCode, airportsNear, countryAt } from "./airports";
import { CONNECTION_MIN, LIMITED, limitedRoute } from "./flight-network";
import { NoRouteError, cached, routeLeg } from "./maps";
import { type TrainOption, trainsBetween } from "./rail";

export type StageRequest = {
  from: Coord & { name: string };
  to: Coord & { name: string };
  fromCountry?: string;
  toCountry?: string;
  mode: StageMode;
  train?: string;
  fromAirport?: string;
  toAirport?: string;
  via?: string;
};

const ROAD_FACTOR = 1.3;
const FALLBACK_ROAD_KMH = 50;
const STATION_BUFFER_MIN = 20;
const AIRPORT_MIN = { domestic: 120, international: 180 };
const MIN_FLIGHT_KM = 400; // no flights offered for shorter hops within a country
const LONG_DRIVE_MIN = 8 * 60;
const AIRPORT_RADIUS_KM = { domestic: 200, international: 800 };
const AIRPORT_OPTIONS = 6;
const TRAIN_AFTER_DRIVE_MIN = 3 * 60;

const regionName = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => (code ? (regionName.of(code) ?? code) : "another country");
const line = (a: Coord, b: Coord): LngLat[] => [
  [a.lng, a.lat],
  [b.lng, b.lat],
];
const estimateDriveMin = (km: number) => ((km * ROAD_FACTOR) / FALLBACK_ROAD_KMH) * 60;

async function road(from: Coord, to: Coord) {
  try {
    return await routeLeg(from, to);
  } catch (error) {
    if (error instanceof NoRouteError) return null;
    throw error;
  }
}

type Named = Coord & { name: string };
type RoadLeg = Awaited<ReturnType<typeof road>>;

function drivePart(from: Named, to: Named, leg: RoadLeg, bus = false): Part {
  const factor = bus ? ESTIMATE.busTimeFactor : 1;
  if (leg) {
    return {
      kind: "drive",
      from,
      to,
      distanceKm: leg.distanceKm,
      durationMin: leg.durationMin * factor,
      geometry: leg.geometry,
      basis: "road",
      ...(leg.via ? { via: leg.via } : {}),
    };
  }
  const km = haversineKm(from, to);
  return { kind: "drive", from, to, distanceKm: km * ROAD_FACTOR, durationMin: estimateDriveMin(km) * factor, geometry: line(from, to), basis: "estimate" };
}

// A drive between two points: the real road if there is one, otherwise a clearly marked estimate.
async function drive(from: Named, to: Named, bus = false): Promise<Part | null> {
  if (haversineKm(from, to) < 0.3) return null;
  return drivePart(from, to, await road(from, to), bus);
}

const station = (s: TrainOption["from"]) => ({ name: `${s.name} station`, lat: s.lat, lng: s.lng });

// Drive to the station, the train itself, and the drive on from the station at the other end.
async function trainParts(from: Named, to: Named, t: TrainOption): Promise<Part[]> {
  const [access, egress] = await Promise.all([drive(from, station(t.from)), drive(station(t.to), to)]);
  return [...(access ? [access] : []), trainPart(t), ...(egress ? [egress] : [])];
}

const trainsIn = (country: string, from: Coord, to: Coord, limit?: number) =>
  country === "IN" ? trainsBetween(from, to, limit) : [];

// Getting to or from an airport over land, any way the traveller likes: by road, or by train when that is faster.
async function overland(from: Named, to: Named, country: string): Promise<{ parts: Part[]; waitMin: number }> {
  if (haversineKm(from, to) < 0.3) return { parts: [], waitMin: 0 };
  const [train] = trainsIn(country, from, to, 1);
  const car = await road(from, to);
  // Short hops are a taxi ride; a train is only worth it once the drive would take a good part of the day.
  if (train && (!car || (car.durationMin > TRAIN_AFTER_DRIVE_MIN && train.doorToDoorMin < car.durationMin))) {
    return { parts: await trainParts(from, to, train), waitMin: STATION_BUFFER_MIN };
  }
  return { parts: [drivePart(from, to, car)], waitMin: 0 };
}

// A quick guess at the same, used to compare airports before any road is looked up.
function overlandGuess(from: Coord, to: Coord, country: string): number {
  const car = estimateDriveMin(haversineKm(from, to));
  if (car <= TRAIN_AFTER_DRIVE_MIN) return car;
  const [train] = trainsIn(country, from, to, 1);
  return Math.min(car, train?.doorToDoorMin ?? Infinity);
}

type FlightPlan = {
  from: Airport;
  to: Airport;
  // The hub where travellers change planes, when no direct flights run between the two countries.
  via: Airport | null;
  fromOptions: AirportChoice[];
  toOptions: AirportChoice[];
  viaOptions: AirportChoice[];
  km: number;
  doorToDoorMin: number;
};

// The airport pair that makes the whole trip shortest, honouring airports the traveller chose. International
// flights only use airports with international flights, reached over land however is fastest. Where no direct
// flights run (see flight-network.ts), the trip connects through the hub that makes it shortest.
function planFlight(req: StageRequest, countries: { from: string; to: string }): FlightPlan | null {
  const international = countries.from !== countries.to;
  if (!international && (haversineKm(req.from, req.to) < MIN_FLIGHT_KM || LIMITED[countries.from])) return null;
  const radius = international ? AIRPORT_RADIUS_KM.international : AIRPORT_RADIUS_KM.domestic;
  const route = limitedRoute(countries.from, countries.to);
  // Only airports in the traveller's own country: nobody crosses a border by road to catch a flight.
  const near = (p: Coord, country: string, chosen?: string) => {
    const inCountry = airportsNear(p, radius, 60).filter((a) => !country || a.country === country);
    // In a limited country only the airports with current flights, even if that leaves none.
    const served = LIMITED[country] ? inCountry.filter((a) => LIMITED[country].airports.includes(a.iata)) : null;
    const gateways = international ? inCountry.filter((a) => a.gateway) : [];
    const list = (served ?? (gateways.length ? gateways : inCountry))
      .map((a) => ({ ...a, groundMin: international ? overlandGuess(p, a, country) : estimateDriveMin(a.km) }))
      .sort((a, b) => a.groundMin - b.groundMin)
      .slice(0, international ? AIRPORT_OPTIONS : 4);
    const pick = chosen ? list.filter((a) => a.iata === chosen.toUpperCase()) : [];
    return { list, candidates: pick.length ? pick : list };
  };
  const a = near(req.from, countries.from, req.fromAirport);
  const b = near(req.to, countries.to, req.toAirport);
  const choice = (p: Airport & { km: number }): AirportChoice => ({ iata: p.iata, name: p.name, city: p.city, km: Math.round(p.km) });

  // Air time for one airport pair, direct or through a hub.
  const hubs = route?.connect ? route.rule.hubs.map(airportByCode).filter((h): h is Airport => h !== undefined) : [];
  const flying = (x: Coord, y: Coord, hub: Airport | null) =>
    hub
      ? { km: haversineKm(x, hub) + haversineKm(hub, y), min: flightMin(haversineKm(x, hub)) + CONNECTION_MIN + flightMin(haversineKm(hub, y)) }
      : { km: haversineKm(x, y), min: flightMin(haversineKm(x, y)) };
  const chosenHub = hubs.filter((h) => h.iata === req.via?.toUpperCase());
  const hubCandidates: (Airport | null)[] = route?.connect ? (chosenHub.length ? chosenHub : hubs) : [null];

  let best: FlightPlan | null = null;
  for (const x of a.candidates) {
    for (const y of b.candidates) {
      if (x.iata === y.iata) continue;
      for (const hub of hubCandidates) {
        const air = flying(x, y, hub);
        const total = x.groundMin + air.min + y.groundMin;
        if (!best || total < best.doorToDoorMin) {
          best = { from: x, to: y, via: hub, km: air.km, doorToDoorMin: total, fromOptions: a.list.map(choice), toOptions: b.list.map(choice), viaOptions: [] };
        }
      }
    }
  }
  // Every hub, quickest first for the chosen airports; km is the total distance flown through it.
  if (best?.via) {
    const { from, to } = best;
    best.viaOptions = hubs
      .map((h) => ({ h, air: flying(from, to, h) }))
      .sort((p, q) => p.air.min - q.air.min)
      .map(({ h, air }) => choice({ ...h, km: air.km }));
  }
  return best;
}

const trainChoice = (t: TrainOption): TrainChoice => ({
  number: t.number,
  name: t.name,
  days: t.days,
  departure: t.departure,
  arrival: t.arrival,
  arrivalDayOffset: t.arrivalDayOffset,
  durationMin: t.durationMin,
  from: { code: t.from.code, name: t.from.name },
  to: { code: t.to.code, name: t.to.name },
});

function trainPart(t: TrainOption): Part {
  let km = 0;
  for (let i = 1; i < t.stops.length; i++) km += haversineKm(t.stops[i - 1], t.stops[i]);
  return {
    kind: "train",
    from: { name: `${t.from.name} (${t.from.code})`, lat: t.from.lat, lng: t.from.lng },
    to: { name: `${t.to.name} (${t.to.code})`, lat: t.to.lat, lng: t.to.lng },
    distanceKm: km * 1.05,
    durationMin: t.durationMin,
    geometry: t.stops.map((s) => [s.lng, s.lat] as LngLat),
    basis: "timetable",
    train: { number: t.number, name: t.name, days: t.days, departure: t.departure, arrival: t.arrival, arrivalDayOffset: t.arrivalDayOffset },
  };
}

export function planStage(req: StageRequest): Promise<PlannedStage> {
  return cached(`stage|${JSON.stringify(req)}`, () => build(req));
}

async function build(req: StageRequest): Promise<PlannedStage> {
  const fromCountry = req.fromCountry || countryAt(req.from);
  const toCountry = req.toCountry || countryAt(req.to);
  const crossBorder = fromCountry !== toCountry;
  const trainOptions = !crossBorder && fromCountry === "IN" ? trainsBetween(req.from, req.to) : [];
  const flight = planFlight(req, { from: fromCountry, to: toCountry });
  const available = { car: !crossBorder, bus: !crossBorder, train: trainOptions.length > 0, flight: flight !== null };
  const notes: string[] = [];
  const limited = limitedRoute(fromCountry, toCountry);

  let roadLeg: Awaited<ReturnType<typeof road>> | undefined;
  const getRoad = async () => (roadLeg === undefined ? (roadLeg = crossBorder ? null : await road(req.from, req.to)) : roadLeg);

  let mode: TravelMode;
  if (crossBorder) {
    mode = "flight";
    if ((req.mode === "car" || req.mode === "bus") && limited) {
      notes.push(limited.rule.overland);
    } else if (req.mode !== "auto" && req.mode !== "flight") {
      notes.push(`There is no way to go by ${req.mode} between ${countryName(fromCountry)} and ${countryName(toCountry)}; planned as a flight.`);
    }
  } else if (req.mode === "auto") {
    const options: { mode: TravelMode; min: number }[] = [];
    const car = await getRoad();
    if (car) options.push({ mode: "car", min: car.durationMin });
    if (trainOptions[0]) options.push({ mode: "train", min: trainOptions[0].doorToDoorMin });
    // Flying is only weighed when the ground journey would be a long day; then the fastest door to door wins.
    const ground = Math.min(...options.map((o) => o.min));
    if (flight && ground > LONG_DRIVE_MIN) options.push({ mode: "flight", min: flight.doorToDoorMin + AIRPORT_MIN.domestic });
    mode = options.sort((a, b) => a.min - b.min)[0]?.mode ?? "car";
  } else if (req.mode === "train" && !available.train) {
    mode = "car";
    notes.push("No direct train runs between stations near these places; planned by car.");
  } else if (req.mode === "flight" && !available.flight) {
    mode = "car";
    notes.push("There is no flight worth taking between these places; planned by car.");
  } else {
    mode = req.mode;
  }

  const parts: Part[] = [];
  let waitMin = 0;
  let noRoute = false;
  let trains: TrainChoice[] = [];

  if (mode === "flight" && flight) {
    const fromAirport = { name: `${flight.from.city || flight.from.name} airport (${flight.from.iata})`, lat: flight.from.lat, lng: flight.from.lng };
    const toAirport = { name: `${flight.to.city || flight.to.name} airport (${flight.to.iata})`, lat: flight.to.lat, lng: flight.to.lng };
    const [access, egress] = await Promise.all([overland(req.from, fromAirport, fromCountry), overland(toAirport, req.to, toCountry)]);
    parts.push(...access.parts);
    const hub = flight.via && { name: `${flight.via.city || flight.via.name} airport (${flight.via.iata})`, lat: flight.via.lat, lng: flight.via.lng };
    const legs: [Airport, typeof fromAirport, Airport, typeof toAirport][] =
      flight.via && hub ? [[flight.from, fromAirport, flight.via, hub], [flight.via, hub, flight.to, toAirport]] : [[flight.from, fromAirport, flight.to, toAirport]];
    for (const [a, aPoint, b, bPoint] of legs) {
      const km = haversineKm(a, b);
      parts.push({
        kind: "flight",
        from: aPoint,
        to: bPoint,
        distanceKm: km,
        durationMin: flightMin(km),
        geometry: greatCircle(a, b, 48).map((c) => [c.lng, c.lat] as LngLat),
        basis: "estimate",
        flight: { from: a.iata, to: b.iata },
      });
    }
    parts.push(...egress.parts);
    waitMin =
      (crossBorder ? AIRPORT_MIN.international : AIRPORT_MIN.domestic) + (flight.via ? CONNECTION_MIN : 0) + access.waitMin + egress.waitMin;

    if (limited && flight.via) {
      notes.push(
        `There are no regular direct flights between ${countryName(limited.other)} and ${limited.rule.name}, so this is planned with a connection in ${flight.via.city || flight.via.name}. You can choose another connecting city.`,
      );
      const listed = limited.rule.listedDirect?.[limited.other];
      if (listed) notes.push(listed);
    }
    if (limited) notes.push(limited.rule.advisory);
  } else if (mode === "train") {
    const chosen = trainOptions.find((t) => t.number === req.train) ?? trainOptions[0];
    parts.push(...(await trainParts(req.from, req.to, chosen)));
    waitMin = STATION_BUFFER_MIN;
    trains = trainOptions.map(trainChoice);
  } else if (crossBorder) {
    noRoute = true;
    notes.push(`No road or scheduled flight connects these places in ${countryName(fromCountry)} and ${countryName(toCountry)}.`);
  } else {
    const leg = await getRoad();
    if (leg) {
      parts.push(drivePart(req.from, req.to, leg, mode === "bus"));
    } else {
      noRoute = true;
      notes.push("No road route was found between these places.");
    }
  }

  if (mode !== "train") trains = trainOptions.map(trainChoice);
  for (const p of parts) {
    if (p.kind === "drive" && p.durationMin > LONG_DRIVE_MIN) {
      notes.push(`Long drive: about ${formatDuration(p.durationMin)} on the road. Plan a break or an overnight stop.`);
    }
  }

  return {
    mode,
    available,
    crossBorder,
    noRoute,
    parts,
    waitMin,
    distanceKm: parts.reduce((s, p) => s + p.distanceKm, 0),
    durationMin: parts.reduce((s, p) => s + p.durationMin, 0) + waitMin,
    notes,
    trains,
    airports: flight ? { from: flight.fromOptions, to: flight.toOptions, via: flight.viaOptions } : null,
  };
}
