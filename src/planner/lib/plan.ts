import { type Coord, boundsOf, distanceToPolyline, expandBounds, fromLngLat, haversineKm, inBounds } from "./geo";
import type { Journey, Place } from "./journey";
import type { Mazaar } from "./mazaars";
import { optimiseOrder } from "./optimize";
import type { PlannedStage, StageMode } from "./stage";
import { ESTIMATE, type JourneyMode, type TravelMode } from "./travel";

export const ROAD_FACTOR = 1.3;
export const FALLBACK_ROAD_SPEED_KMH = 50;

export type DistanceMatrix = (number | null)[][];

const BORDER_PENALTY_KM = 3000;

// Road distances where known, otherwise straight-line distance scaled up to approximate roads.
// Crossing a border costs extra, so all the mazaars in one country are visited together.
export function costMatrix(points: (Coord & { countryCode?: string })[], road?: DistanceMatrix | null): number[][] {
  return points.map((a, i) =>
    points.map((b, j) => {
      if (i === j) return 0;
      const known = road?.[i]?.[j];
      const border = a.countryCode && b.countryCode && a.countryCode !== b.countryCode ? BORDER_PENALTY_KM : 0;
      return (known ?? haversineKm(a, b) * ROAD_FACTOR) + border;
    }),
  );
}

export function orderVisits(
  start: Place,
  visits: Place[],
  matrix: number[][],
  roundTrip: boolean,
  customOrder: string[] | null,
): Place[] {
  if (customOrder) {
    const byId = new Map(visits.map((p) => [p.id, p]));
    const kept = customOrder.map((id) => byId.get(id)).filter((p): p is Place => !!p);
    const added = visits.filter((p) => !customOrder.includes(p.id));
    return [...kept, ...added];
  }
  return optimiseOrder(matrix, roundTrip).map((i) => visits[i - 1]);
}

export const legKey = (from: Place, to: Place) => `${from.id}>${to.id}`;

// What to ask the planner for: the traveller's choice for this stage, their overall choice, or the fastest
// ("auto"). Before a travel mode is picked, stages assume car so nearby mazaars are found along real roads.
export function requestedMode(mode: JourneyMode | null, override?: TravelMode): StageMode {
  if (mode === null) return "car";
  if (override) return override;
  return mode === "mixed" ? "auto" : mode;
}

export type Leg = {
  key: string;
  index: number;
  from: Place;
  to: Place;
  requested: StageMode;
  straightKm: number;
  train?: string;
  airports?: { from?: string; to?: string; via?: string };
};

type LegChoices = Pick<Journey, "mode" | "legModes" | "roundTrip"> & Partial<Pick<Journey, "legTrains" | "legAirports">>;

export function buildLegs(journey: LegChoices, start: Place, ordered: Place[]): Leg[] {
  const sequence = [start, ...ordered, ...(journey.roundTrip && ordered.length ? [start] : [])];
  const legs: Leg[] = [];
  for (let i = 1; i < sequence.length; i++) {
    const from = sequence[i - 1];
    const to = sequence[i];
    const key = legKey(from, to);
    legs.push({
      key,
      index: i - 1,
      from,
      to,
      straightKm: haversineKm(from, to),
      requested: requestedMode(journey.mode, journey.legModes[key]),
      train: journey.legTrains?.[key],
      airports: journey.legAirports?.[key],
    });
  }
  return legs;
}

export type StageStatus = "pending" | "ready" | "no-road" | "error";

export type Stage = Leg & {
  status: StageStatus;
  mode: TravelMode;
  plan: PlannedStage | null;
  distanceKm: number | null;
  durationMin: number | null;
  geometry: Coord[];
};

export function stageFromPlan(leg: Leg, plan: PlannedStage | undefined, failed: boolean): Stage {
  const guess: TravelMode = leg.requested === "auto" ? "car" : leg.requested;
  if (!plan) {
    return { ...leg, status: failed ? "error" : "pending", mode: guess, plan: null, distanceKm: null, durationMin: null, geometry: [leg.from, leg.to] };
  }
  const geometry = plan.parts.flatMap((p) => p.geometry.map(fromLngLat));
  return {
    ...leg,
    status: plan.noRoute ? "no-road" : "ready",
    mode: plan.mode,
    plan,
    distanceKm: plan.noRoute ? null : plan.distanceKm,
    durationMin: plan.noRoute ? null : plan.durationMin,
    geometry: geometry.length > 1 ? geometry : [leg.from, leg.to],
  };
}

export type Totals = {
  distanceKm: number;
  durationMin: number;
  hasEstimates: boolean;
  hasTrains: boolean;
  pending: boolean;
  unavailable: number;
};

export function totalsOf(stages: Stage[]): Totals {
  return stages.reduce<Totals>(
    (t, s) => ({
      distanceKm: t.distanceKm + (s.distanceKm ?? 0),
      durationMin: t.durationMin + (s.durationMin ?? 0),
      hasEstimates: t.hasEstimates || !!s.plan?.parts.some((p) => p.basis === "estimate"),
      hasTrains: t.hasTrains || !!s.plan?.parts.some((p) => p.kind === "train"),
      pending: t.pending || s.status === "pending",
      unavailable: t.unavailable + (s.status === "no-road" || s.status === "error" ? 1 : 0),
    }),
    { distanceKm: 0, durationMin: 0, hasEstimates: false, hasTrains: false, pending: false, unavailable: 0 },
  );
}

export type Corridor = {
  stageIndex: number;
  from: Coord;
  to: Coord;
  mode: "car" | "bus";
  geometry: Coord[];
  distanceKm: number | null;
  durationMin: number | null;
};

// The stretches actually driven, where a mazaar near the road can be visited. Trains and flights are left out.
export function corridorsOf(stages: Stage[]): Corridor[] {
  return stages.flatMap((s, stageIndex): Corridor[] => {
    const drives = s.plan?.parts.filter((p) => p.kind === "drive") ?? [];
    return drives.map((p) => ({
      stageIndex,
      from: { lat: p.from.lat, lng: p.from.lng },
      to: { lat: p.to.lat, lng: p.to.lng },
      mode: s.mode === "bus" ? "bus" : "car",
      geometry: p.geometry.map(fromLngLat),
      distanceKm: p.basis === "road" ? p.distanceKm : null,
      durationMin: p.basis === "road" ? p.durationMin : null,
    }));
  });
}

export type Candidate = {
  mazaar: Mazaar;
  stageIndex: number;
  corridorIndex: number;
  offRouteKm: number;
  sortKey: number;
};

// Mazaars within radiusKm of the roads actually driven, each tied to its nearest stretch.
export function findCandidates(
  corridors: Pick<Corridor, "stageIndex" | "geometry">[],
  mazaars: readonly Mazaar[],
  exclude: Set<string>,
  radiusKm: number,
): Candidate[] {
  const prepared = corridors.map((c) => {
    const bounds = boundsOf(c.geometry);
    return { line: c.geometry, bounds: bounds && expandBounds(bounds, radiusKm) };
  });

  const found: Candidate[] = [];
  for (const m of mazaars) {
    if (exclude.has(m.id)) continue;
    let best: Candidate | null = null;
    prepared.forEach((c, corridorIndex) => {
      if (c.line.length < 2 || !c.bounds || !inBounds(m, c.bounds)) return;
      const hit = distanceToPolyline(m, c.line);
      if (hit.distanceKm <= radiusKm && (!best || hit.distanceKm < best.offRouteKm)) {
        best = {
          mazaar: m,
          stageIndex: corridors[corridorIndex].stageIndex,
          corridorIndex,
          offRouteKm: hit.distanceKm,
          sortKey: corridorIndex + hit.index / c.line.length,
        };
      }
    });
    if (best) found.push(best);
  }
  return found.sort((a, b) => a.sortKey - b.sortKey);
}

export type Detour = { km: number; min: number; estimate: boolean };
export type RoadFigures = { km: number; min: number } | null;

// Extra travel from visiting a candidate on the way: out to the mazaar and on, minus the stretch itself.
export function detourFor(
  candidate: Candidate,
  corridor: Pick<Corridor, "from" | "to" | "mode" | "distanceKm" | "durationMin">,
  legs: { out: RoadFigures; back: RoadFigures },
): Detour {
  const m = candidate.mazaar;
  const { out, back } = legs;
  const busFactor = corridor.mode === "bus" ? ESTIMATE.busTimeFactor : 1;

  if (out && back && corridor.distanceKm != null && corridor.durationMin != null) {
    return {
      km: Math.max(0, out.km + back.km - corridor.distanceKm),
      min: Math.max(0, out.min + back.min - corridor.durationMin / busFactor) * busFactor,
      estimate: false,
    };
  }

  const km = Math.max(0, (haversineKm(corridor.from, m) + haversineKm(m, corridor.to) - haversineKm(corridor.from, corridor.to)) * ROAD_FACTOR);
  return { km, min: (km / FALLBACK_ROAD_SPEED_KMH) * 60 * busFactor, estimate: true };
}
