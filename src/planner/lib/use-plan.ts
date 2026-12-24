
import { useQueries, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { type StageParams, fetchRoadMatrix, fetchStage } from "./api";
import { encodeCoords } from "./coords";
import type { Coord } from "./geo";
import { type Journey, type Place, mazaarIdOf, mazaarPlace, visitPlaces } from "./journey";
import {
  type Candidate,
  type Detour,
  type Leg,
  type RoadFigures,
  type Stage,
  buildLegs,
  corridorsOf,
  costMatrix,
  detourFor,
  findCandidates,
  orderVisits,
  stageFromPlan,
  totalsOf,
} from "./plan";
import { MAZAARS } from "./mazaars";

const ORDER_LIMIT = 25;
const MAX_CANDIDATES = 25;

const matrixQuery = (origins: Coord[], destinations: Coord[]) => ({
  queryKey: ["road-matrix", encodeCoords(origins), encodeCoords(destinations)],
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchRoadMatrix(origins, destinations, signal),
  staleTime: Infinity,
  gcTime: 1000 * 60 * 60,
  retry: 1,
});

// Keyed from the stage's ends first, so one stage's queries can be retried together.
export const stageQueryKey = (from: Coord, to: Coord) => ["stage", encodeCoords([from, to])];

const stageQuery = (p: StageParams) => ({
  queryKey: [
    ...stageQueryKey(p.from, p.to),
    p.mode,
    p.from.name,
    p.to.name,
    p.from.countryCode ?? "",
    p.to.countryCode ?? "",
    p.train ?? "",
    p.airports?.from ?? "",
    p.airports?.to ?? "",
    p.airports?.via ?? "",
  ],
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchStage(p, signal),
  staleTime: Infinity,
  gcTime: 1000 * 60 * 60,
  retry: 1,
});

// Every stop to every stop, used to choose the visiting order.
function useRoadMatrix(points: Coord[], enabled: boolean) {
  return useQuery({
    ...matrixQuery(points, points),
    enabled: enabled && points.length >= 2 && points.length <= ORDER_LIMIT,
  });
}

function useStages(legs: Leg[]): Stage[] {
  const results = useQueries({
    queries: legs.map((leg) =>
      stageQuery({ from: leg.from, to: leg.to, mode: leg.requested, train: leg.train, airports: leg.airports }),
    ),
  });
  const version = results.map((r) => `${r.status}:${r.dataUpdatedAt}`).join(",");
  return useMemo(
    () => legs.map((leg, i) => stageFromPlan(leg, results[i]?.data, results[i]?.isError ?? false)),
    // version changes exactly when any result does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [legs, version],
  );
}

export type Plan = {
  start: Place | null;
  ordered: Place[];
  stages: Stage[];
  totals: ReturnType<typeof totalsOf>;
  ordering: boolean;
};

// Orders the stops, then has the server plan every stage of the journey.
export function usePlan(journey: Journey | null | undefined, options: { chosenOnly?: boolean } = {}): Plan {
  const { chosenOnly = false } = options;
  const start = journey?.start ?? null;

  const visits = useMemo(() => {
    if (!journey) return [];
    if (!chosenOnly) return visitPlaces(journey);
    const startId = start ? mazaarIdOf(start) : null;
    return journey.mazaarIds
      .filter((id) => id !== startId)
      .map(mazaarPlace)
      .filter((p): p is Place => p !== null);
  }, [journey, chosenOnly, start]);

  const points = useMemo(() => (start ? [start, ...visits] : []), [start, visits]);
  const wantsRoad = !journey?.mode || journey.mode === "car" || journey.mode === "bus" || journey.mode === "mixed";
  const needsOrder = points.length >= 3 && !(journey?.customOrder && !chosenOnly);
  const matrix = useRoadMatrix(points, wantsRoad && needsOrder);
  const ordering = needsOrder && wantsRoad && matrix.isPending && matrix.fetchStatus !== "idle";

  const ordered = useMemo(() => {
    if (!start || ordering) return [];
    const costs = costMatrix(points, matrix.data?.distanceKm);
    return orderVisits(start, visits, costs, journey?.roundTrip ?? true, chosenOnly ? null : journey?.customOrder ?? null);
  }, [start, ordering, points, matrix.data, visits, journey?.roundTrip, journey?.customOrder, chosenOnly]);

  const legs = useMemo(
    () => (start && journey && ordered.length ? buildLegs(journey, start, ordered) : []),
    [start, journey, ordered],
  );
  const stages = useStages(legs);

  const totals = useMemo(() => totalsOf(stages), [stages]);
  return { start, ordered, stages, totals, ordering };
}

export type NearbyMazaar = Candidate & { detour: Detour | null; between: [Place, Place] };

// Mazaars near the roads being driven, each with the extra travel it would add.
export function useNearby(journey: Journey | null | undefined, plan: Plan) {
  const ready = plan.stages.length > 0 && plan.stages.every((s) => s.status !== "pending");
  const corridors = useMemo(() => corridorsOf(plan.stages), [plan.stages]);

  const candidates = useMemo(() => {
    if (!journey || !ready) return [];
    const exclude = new Set(journey.mazaarIds);
    const startId = journey.start ? mazaarIdOf(journey.start) : null;
    if (startId) exclude.add(startId);
    return findCandidates(corridors, MAZAARS, exclude, journey.radiusKm)
      .sort((a, b) => a.offRouteKm - b.offRouteKm)
      .slice(0, MAX_CANDIDATES)
      .sort((a, b) => a.sortKey - b.sortKey);
  }, [journey, ready, corridors]);

  // Candidates on the same stretch are looked up together: its start -> mazaars, and mazaars -> its end.
  const groups = useMemo(() => {
    const byCorridor = new Map<number, number[]>();
    candidates.forEach((c, i) => byCorridor.set(c.corridorIndex, [...(byCorridor.get(c.corridorIndex) ?? []), i]));
    return [...byCorridor].map(([corridorIndex, members]) => ({
      out: corridors[corridorIndex].from,
      back: corridors[corridorIndex].to,
      members,
      points: members.map((i) => candidates[i].mazaar as Coord),
    }));
  }, [candidates, corridors]);

  const lookups = useQueries({
    queries: groups.flatMap((g) => [matrixQuery([g.out], g.points), matrixQuery(g.points, [g.back])]),
  });
  // Each stretch's detours appear as soon as its own two lookups are back; one slow reply holds up nothing else.
  const busy = (q: (typeof lookups)[number] | undefined) => !!q && q.isPending && q.fetchStatus !== "idle";
  const groupWaiting = groups.map((_, gi) => busy(lookups[gi * 2]) || busy(lookups[gi * 2 + 1]));
  const waitingKey = groupWaiting.join(",");
  const lookupVersion = lookups.map((q) => q.dataUpdatedAt).join(",");

  const nearby: NearbyMazaar[] = useMemo(() => {
    const legs = new Map<number, { out: RoadFigures; back: RoadFigures }>();
    const pending = new Set<number>();
    groups.forEach((g, gi) => {
      if (groupWaiting[gi]) g.members.forEach((candidateIndex) => pending.add(candidateIndex));
      const outData = lookups[gi * 2]?.data;
      const backData = lookups[gi * 2 + 1]?.data;
      g.members.forEach((candidateIndex, j) => {
        const figures = (km?: number | null, min?: number | null) => (km != null && min != null ? { km, min } : null);
        legs.set(candidateIndex, {
          out: figures(outData?.distanceKm[0]?.[j], outData?.durationMin[0]?.[j]),
          back: figures(backData?.distanceKm[j]?.[0], backData?.durationMin[j]?.[0]),
        });
      });
    });
    return candidates.map((c, i) => {
      const stage = plan.stages[c.stageIndex];
      const detour = pending.has(i) ? null : detourFor(c, corridors[c.corridorIndex], legs.get(i) ?? { out: null, back: null });
      return { ...c, detour, between: [stage.from, stage.to] };
    });
    // lookupVersion and waitingKey change exactly when any lookup's data or state does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidates, groups, corridors, plan.stages, waitingKey, lookupVersion]);

  // Loading only until the route is known; detours still being worked out show as such on each mazaar.
  return { nearby, loading: !ready, detoursPending: groupWaiting.some(Boolean) };
}
