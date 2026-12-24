import { z } from "zod";
import { matrix, reversePlace, searchPlaces } from "@/planner/engine/maps";
import type { Coord } from "./geo";
import { type Place, PlaceSchema } from "./journey";
import { PlannedStageSchema, type StageMode } from "./stage";

// There is no planner server: roads and place names come straight from the free public services (OSRM, Photon),
// and the stage planner, with its large train and airport tables, loads only when the first stage is planned.

const MatrixSchema = z.object({
  distanceKm: z.array(z.array(z.number().nullable())),
  durationMin: z.array(z.array(z.number().nullable())),
});
export type RoadMatrix = z.infer<typeof MatrixSchema>;

const MAX_PAIRS = 625;

// Rows are origins, columns destinations. Ask only for the pairs you need: the public servers are shared.
export async function fetchRoadMatrix(origins: Coord[], destinations: Coord[], signal?: AbortSignal) {
  if (origins.length * destinations.length > MAX_PAIRS) throw new Error(`Ask for at most ${MAX_PAIRS} pairs`);
  signal?.throwIfAborted();
  return MatrixSchema.parse(await matrix(origins, destinations));
}

export type Suggestion = Place;

// `session` is kept so callers need not change; the free geocoder has no billing sessions.
export async function fetchPlaces(query: string, _session: string, near?: Coord, signal?: AbortSignal) {
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return [];
  signal?.throwIfAborted();
  return searchPlaces(q, near);
}

// Suggestions already carry their coordinates.
export const resolvePlace = async (s: Suggestion, _session: string): Promise<Place> => s;

export async function fetchReverse(point: Coord) {
  const place = await reversePlace(point.lat, point.lng);
  if (!place) throw new Error("No place found here");
  return PlaceSchema.parse(place);
}

export type StageParams = {
  from: Place;
  to: Place;
  mode: StageMode;
  train?: string;
  airports?: { from?: string; to?: string; via?: string };
};

// One stage: road, train or flight, with the choices the traveller can change.
export async function fetchStage(p: StageParams, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const { planStage } = await import("@/planner/engine/stage");
  const stage = await planStage({
    from: { lat: p.from.lat, lng: p.from.lng, name: p.from.name.slice(0, 160) },
    to: { lat: p.to.lat, lng: p.to.lng, name: p.to.name.slice(0, 160) },
    mode: p.mode,
    fromCountry: p.from.countryCode,
    toCountry: p.to.countryCode,
    train: p.train,
    fromAirport: p.airports?.from,
    toAirport: p.airports?.to,
    via: p.airports?.via,
  });
  signal?.throwIfAborted();
  return PlannedStageSchema.parse(stage);
}
