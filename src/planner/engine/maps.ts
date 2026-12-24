import type { Coord } from "@/planner/lib/geo";
import type { Place } from "@/planner/lib/journey";
import * as osrm from "./osrm";
import * as photon from "./photon";
import { type Matrix, NoRouteError, type RoadLeg } from "./types";

export { NoRouteError } from "./types";

// Everything runs in the browser against the free public services: OSRM for roads and Photon for place names.
const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 2000;
const memo = new Map<string, { at: number; value: Promise<unknown> }>();

// Remembers answers for a day while the page stays open, and merges identical requests made at the same moment.
// A failed lookup is forgotten at once so "Try again" really asks again.
export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as Promise<T>;
  const value = load();
  value.catch(() => memo.delete(key));
  memo.set(key, { at: Date.now(), value });
  if (memo.size > MAX_ENTRIES) memo.delete(memo.keys().next().value!);
  return value;
}

const key = (points: Coord[]) => points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");

export const routeLeg = (from: Coord, to: Coord): Promise<RoadLeg> =>
  cached(`route|${key([from, to])}`, () => osrm.routeLeg(from, to));

export const matrix = (origins: Coord[], destinations: Coord[]): Promise<Matrix> =>
  cached(`matrix|${key(origins)}|${key(destinations)}`, () => osrm.matrix(origins, destinations));

export const searchPlaces = (query: string, near?: Coord): Promise<Place[]> =>
  cached(`search|${query.toLowerCase()}|${near ? key([near]) : ""}`, () => photon.searchPlaces(query, near));

export const reversePlace = (lat: number, lng: number): Promise<Place | null> =>
  cached(`reverse|${lat.toFixed(4)},${lng.toFixed(4)}`, () => photon.reversePlace(lat, lng));
