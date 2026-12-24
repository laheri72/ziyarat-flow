import type { LngLat } from "@/planner/lib/geo";

export class NoRouteError extends Error {}

export type RoadLeg = { distanceKm: number; durationMin: number; geometry: LngLat[]; via?: string };

// Rows are origins, columns destinations; null where no road connects them.
export type Matrix = { distanceKm: (number | null)[][]; durationMin: (number | null)[][] };
