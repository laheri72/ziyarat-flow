import { describe, expect, it } from "vitest";
import type { Place } from "./journey";
import type { Mazaar } from "./mazaars";
import {
  type Corridor,
  type Leg,
  buildLegs,
  corridorsOf,
  costMatrix,
  detourFor,
  findCandidates,
  orderVisits,
  stageFromPlan,
  totalsOf,
} from "./plan";
import type { Part, PlannedStage } from "./stage";

const place = (id: string, lat: number, lng: number, countryCode?: string): Place => ({
  id, kind: "place", name: id, detail: "", lat, lng, ...(countryCode ? { countryCode } : {}),
});
const mazaar = (id: string, lat: number, lng: number): Mazaar => ({
  id, name: id, aka: [], buried: [], city: id, region: "", country: "India", countryCode: "IN",
  lat, lng, precision: "site", description: "", duat: [], others: [], about: "", nearbyZiyarat: [], gallery: [],
});

const start = place("start", 20, 72);
const a = place("a", 20, 73);
const b = place("b", 20, 74);
const c = place("c", 20, 75);

describe("orderVisits", () => {
  it("optimises when no custom order is set", () => {
    const visits = [c, a, b];
    const matrix = costMatrix([start, ...visits]);
    expect(orderVisits(start, visits, matrix, false, null).map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("keeps a custom order and appends stops added later", () => {
    const visits = [a, b, c];
    const matrix = costMatrix([start, ...visits]);
    expect(orderVisits(start, visits, matrix, false, ["c", "a", "gone"]).map((p) => p.id)).toEqual(["c", "a", "b"]);
  });
});

describe("costMatrix", () => {
  it("prefers road distances and falls back to scaled straight lines", () => {
    const m = costMatrix([start, a], [[0, null], [99, 0]]);
    expect(m[1][0]).toBe(99);
    expect(m[0][1]).toBeGreaterThan(104 * 1.3);
  });
});

describe("costMatrix with countries", () => {
  it("makes crossing a border costly so each country is visited in one go", () => {
    const m = costMatrix([place("in", 20, 72, "IN"), place("in2", 21, 72, "IN"), place("ye", 15, 44, "YE")]);
    expect(m[0][2] - m[0][1]).toBeGreaterThan(3000);
    expect(m[0][1]).toBeLessThan(200);
  });
});

describe("buildLegs", () => {
  it("returns to the start on a round trip", () => {
    const legs = buildLegs({ mode: "car", legModes: {}, roundTrip: true }, start, [a, b]);
    expect(legs.map((l) => l.key)).toEqual(["start>a", "a>b", "b>start"]);
  });

  it("asks for the stage override, the journey's mode, or the fastest for mixed journeys", () => {
    const legModes = { "start>a": "train" as const };
    expect(buildLegs({ mode: "car", legModes, roundTrip: false }, start, [a])[0].requested).toBe("train");
    expect(buildLegs({ mode: "bus", legModes: {}, roundTrip: false }, start, [a])[0].requested).toBe("bus");
    expect(buildLegs({ mode: "mixed", legModes: {}, roundTrip: false }, start, [a])[0].requested).toBe("auto");
  });

  it("plans by road before a travel mode is chosen", () => {
    const legModes = { "start>a": "train" as const };
    expect(buildLegs({ mode: null, legModes, roundTrip: false }, start, [a])[0].requested).toBe("car");
  });

  it("carries the chosen train and airports", () => {
    const [leg] = buildLegs(
      { mode: "train", legModes: {}, roundTrip: false, legTrains: { "start>a": "12951" }, legAirports: { "start>a": { from: "BOM" } } },
      start,
      [a],
    );
    expect(leg.train).toBe("12951");
    expect(leg.airports).toEqual({ from: "BOM" });
  });
});

const ll = (p: Place): [number, number] => [p.lng, p.lat];
const part = (kind: Part["kind"], from: Place, to: Place, km: number, min: number, basis: Part["basis"] = "road"): Part => ({
  kind,
  from: { name: from.name, lat: from.lat, lng: from.lng },
  to: { name: to.name, lat: to.lat, lng: to.lng },
  distanceKm: km,
  durationMin: min,
  geometry: [ll(from), ll(to)],
  basis,
});
const planned = (mode: PlannedStage["mode"], parts: Part[], extra: Partial<PlannedStage> = {}): PlannedStage => ({
  mode,
  available: { car: true, bus: true, train: false, flight: false },
  crossBorder: false,
  noRoute: false,
  parts,
  waitMin: 0,
  distanceKm: parts.reduce((t, p) => t + p.distanceKm, 0),
  durationMin: parts.reduce((t, p) => t + p.durationMin, 0) + (extra.waitMin ?? 0),
  notes: [],
  trains: [],
  airports: null,
  ...extra,
});
const leg = (from: Place, to: Place, requested: Leg["requested"] = "auto"): Leg => ({
  key: `${from.id}>${to.id}`, index: 0, from, to, requested, straightKm: 0,
});
const stationA = place("station-a", 20.02, 72.1);
const stationB = place("station-b", 20.02, 73.9);

describe("stageFromPlan", () => {
  it("waits, then fails, while there is no plan", () => {
    expect(stageFromPlan(leg(start, a), undefined, false).status).toBe("pending");
    expect(stageFromPlan(leg(start, a), undefined, true).status).toBe("error");
  });

  it("takes the planned mode, figures and the geometry of every part", () => {
    const plan = planned("train", [part("drive", start, stationA, 12, 20), part("train", stationA, stationB, 190, 150, "timetable"), part("drive", stationB, b, 15, 25)], { waitMin: 20 });
    const s = stageFromPlan(leg(start, b), plan, false);
    expect(s).toMatchObject({ status: "ready", mode: "train", distanceKm: 217, durationMin: 215 });
    expect(s.geometry).toHaveLength(6);
  });

  it("reports a stage with no route", () => {
    const s = stageFromPlan(leg(start, b, "car"), planned("car", [], { noRoute: true }), false);
    expect(s).toMatchObject({ status: "no-road", distanceKm: null, durationMin: null });
  });
});

describe("totalsOf", () => {
  it("adds up stages and flags estimates, trains and gaps", () => {
    const t = totalsOf([
      stageFromPlan(leg(start, a), planned("car", [part("drive", start, a, 100, 90)]), false),
      stageFromPlan(leg(a, b), planned("flight", [part("flight", a, b, 300, 64, "estimate")], { waitMin: 120 }), false),
      stageFromPlan(leg(b, c), planned("train", [part("train", b, c, 110, 100, "timetable")]), false),
      stageFromPlan(leg(c, start), planned("car", [], { noRoute: true }), false),
    ]);
    expect(t).toEqual({ distanceKm: 510, durationMin: 374, hasEstimates: true, hasTrains: true, pending: false, unavailable: 1 });
  });
});

describe("corridorsOf", () => {
  it("keeps only the drives, so a train journey is searched near the stations", () => {
    const plan = planned("train", [part("drive", start, stationA, 12, 20), part("train", stationA, stationB, 190, 150, "timetable"), part("drive", stationB, b, 15, 25)]);
    const corridors = corridorsOf([stageFromPlan(leg(start, b), plan, false)]);
    expect(corridors.map((c) => [c.from.lng, c.to.lng])).toEqual([[72, 72.1], [73.9, 74]]);
    expect(corridors[0]).toMatchObject({ stageIndex: 0, mode: "car", distanceKm: 12, durationMin: 20 });
  });

  it("marks bus drives and leaves out stages with no route", () => {
    const corridors = corridorsOf([
      stageFromPlan(leg(start, a, "bus"), planned("bus", [part("drive", start, a, 100, 125)]), false),
      stageFromPlan(leg(a, b), planned("car", [], { noRoute: true }), false),
    ]);
    expect(corridors).toHaveLength(1);
    expect(corridors[0].mode).toBe("bus");
  });
});

const corridor = (from: Place, to: Place, stageIndex = 0): Corridor => ({
  stageIndex, from, to, mode: "car", geometry: [from, to], distanceKm: null, durationMin: null,
});

describe("findCandidates", () => {
  const mazaars = [
    mazaar("on-route", 20.05, 73.5),
    mazaar("far", 21, 73.5),
    mazaar("chosen", 20, 74),
    mazaar("near-end", 20.1, 74.05),
  ];

  it("finds mazaars inside the radius, in travel order, skipping chosen ones", () => {
    const found = findCandidates([corridor(start, a), corridor(a, b, 1)], mazaars, new Set(["chosen"]), 25);
    expect(found.map((f) => f.mazaar.id)).toEqual(["on-route", "near-end"]);
    expect(found[0].offRouteKm).toBeCloseTo(5.6, 0);
    expect(found[1]).toMatchObject({ stageIndex: 1, corridorIndex: 1 });
  });

  it("widens with the radius", () => {
    const found = findCandidates([corridor(start, b)], mazaars, new Set(), 120);
    expect(found.map((f) => f.mazaar.id)).toContain("far");
  });

  it("finds nothing when no road is driven", () => {
    expect(findCandidates([], mazaars, new Set(), 100)).toEqual([]);
  });
});

describe("detourFor", () => {
  const cand = { mazaar: mazaar("x", 20.2, 73), stageIndex: 0, corridorIndex: 0, offRouteKm: 22, sortKey: 0 };
  const car = { from: start, to: b, mode: "car" as const, distanceKm: 200, durationMin: 180 };
  const legs = { out: { km: 120, min: 100 }, back: { km: 110, min: 100 } };

  it("uses road figures when they are known", () => {
    expect(detourFor(cand, car, legs)).toEqual({ km: 30, min: 20, estimate: false });
  });

  it("slows bus timings", () => {
    expect(detourFor(cand, { ...car, mode: "bus", durationMin: 180 * 1.25 }, legs).min).toBeCloseTo(25, 9);
  });

  it("marks the figure as an estimate when road data is missing", () => {
    const d = detourFor(cand, car, { out: null, back: null });
    expect(d.estimate).toBe(true);
    expect(d.km).toBeGreaterThan(0);
  });
});
