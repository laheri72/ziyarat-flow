import stationsRaw from "@/planner/data/rail/stations.json";
import trainsRaw from "@/planner/data/rail/trains.json";
import { type Coord, haversineKm } from "@/planner/lib/geo";

// Indian Railways timetable (see scripts/build-rail-data.mjs). Times are minutes from the day the train starts.
type StationRow = [code: string, name: string, lat: number, lng: number, served: number];
type CallRow = [station: number, arrival: number, departure: number];
type TrainRow = [number: string, name: string, days: number, calls: CallRow[]];

export type Station = { code: string; name: string; lat: number; lng: number; served: number };

export type TrainOption = {
  number: string;
  name: string;
  days: number; // bit 0 = Monday, as seen at the boarding station
  from: Station;
  to: Station;
  departure: number; // minutes after midnight at the boarding station
  arrival: number; // minutes after midnight at the destination station
  arrivalDayOffset: number;
  durationMin: number;
  stops: Pick<Station, "code" | "name" | "lat" | "lng">[];
  doorToDoorMin: number;
};

const ACCESS_SPEED_KMH = 40;
const ROAD_FACTOR = 1.3;
const STATION_BUFFER_MIN = 20;

const stations: Station[] = (stationsRaw as StationRow[]).map(([code, name, lat, lng, served]) => ({ code, name, lat, lng, served }));
const codes = new Set(stations.map((s) => s.code));

const SHORT_FORMS: Record<string, string> = {
  Exp: "Express",
  Ex: "Express",
  Expres: "Express",
  Pass: "Passenger",
  Pgr: "Passenger",
  Spl: "Special",
  Raj: "Rajdhani",
  Sf: "SF",
  Ac: "AC",
  Memu: "MEMU",
  Dmu: "DMU",
  Demu: "DEMU",
  Mrts: "MRTS",
};

// Feed names are abbreviated ("Ndls Tejas Raj"): restore station codes and spell out common short forms.
export const trainName = (name: string) =>
  name
    .replace(/[A-Za-z]+/g, (w) => {
      if (SHORT_FORMS[w]) return SHORT_FORMS[w];
      const code = w.length > 1 && codes.has(w.toUpperCase()) && (w.length <= 3 || !/[aeiou]/i.test(w));
      return code ? w.toUpperCase() : w;
    })
    .replace(/\s+/g, " ")
    .trim();

const trains = (trainsRaw as TrainRow[]).map(([number, name, days, calls]): TrainRow => [number, trainName(name), days, calls]);

// For each station, every train call there as [train index, call index].
const callsAt: [number, number][][] = stations.map(() => []);
trains.forEach(([, , , calls], t) => calls.forEach(([station], c) => callsAt[station].push([t, c])));

const daysCount = (mask: number) => [0, 1, 2, 3, 4, 5, 6].filter((d) => mask & (1 << d)).length;
const rotate = (mask: number, by: number) => {
  const k = ((by % 7) + 7) % 7;
  return ((mask << k) | (mask >> (7 - k))) & 127;
};
const accessMin = (km: number) => ((km * ROAD_FACTOR) / ACCESS_SPEED_KMH) * 60;
const SLEEPER_MIN = 8 * 60;
const NIGHT_PENALTY_MIN = 180;
const isNight = (min: number) => {
  const t = min % 1440;
  return t >= 22 * 60 + 30 || t < 5 * 60;
};

// Stations a traveller would realistically use: close by, with busy junctions preferred over small halts.
export function stationsNear(point: Coord, radiusKm = 50, limit = 6): (Station & { index: number; km: number })[] {
  return stations
    .map((s, index) => ({ ...s, index, km: haversineKm(point, s) }))
    .filter((s) => s.km <= radiusKm && callsAt[s.index].length > 0)
    .map((s) => ({ s, score: s.km - 6 * Math.log2(s.served + 1) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(({ s }) => s);
}

// Direct trains between stations near both points, best first: door-to-door time, nudged towards trains running most days.
export function trainsBetween(from: Coord, to: Coord, limit = 8): TrainOption[] {
  const origins = stationsNear(from);
  const targets = new Map(stationsNear(to).map((s) => [s.index, s]));
  if (origins.length === 0 || targets.size === 0) return [];

  const best = new Map<string, { option: TrainOption; score: number }>();
  for (const origin of origins) {
    for (const [t, i] of callsAt[origin.index]) {
      const [number, name, mask, calls] = trains[t];
      for (let j = i + 1; j < calls.length; j++) {
        const target = targets.get(calls[j][0]);
        if (!target) continue;
        const departure = calls[i][2];
        const arrival = calls[j][1];
        const durationMin = arrival - departure;
        if (durationMin <= 0) continue;
        const doorToDoorMin = accessMin(origin.km) + STATION_BUFFER_MIN + durationMin + accessMin(target.km);
        const days = rotate(mask, Math.floor(departure / 1440));
        // Short journeys that leave or arrive in the middle of the night are a poor choice; long ones are sleeper trains.
        const night = durationMin < SLEEPER_MIN && (isNight(departure) || isNight(arrival)) ? NIGHT_PENALTY_MIN : 0;
        const score = doorToDoorMin + (7 - daysCount(days)) * 15 + night;
        const previous = best.get(number);
        if (previous && previous.score <= score) continue;
        best.set(number, {
          score,
          option: {
            number,
            name,
            days,
            from: stations[origin.index],
            to: stations[target.index],
            departure: departure % 1440,
            arrival: arrival % 1440,
            arrivalDayOffset: Math.floor(arrival / 1440) - Math.floor(departure / 1440),
            durationMin,
            stops: calls.slice(i, j + 1).map(([s]) => {
              const { code, name: stopName, lat, lng } = stations[s];
              return { code, name: stopName, lat, lng };
            }),
            doorToDoorMin,
          },
        });
      }
    }
  }
  return [...best.values()]
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((b) => b.option);
}
