import type { Coord } from "./geo";
import type { Stage } from "./plan";

// Google Maps directions links take an origin, a destination and a few stops between them. Phone browsers allow
// only three, and the links are mostly opened on phones, so longer journeys are split into parts that each start
// where the previous one ended.
const STOPS_PER_LINK = 3;

export type RouteLink = { href: string; from: number; to: number };

const point = (c: Coord) => `${c.lat},${c.lng}`;

// One link per part, for a journey driven all the way; null when any stage is a train or flight, or not ready.
export function googleRouteLinks(stages: Stage[]): RouteLink[] | null {
  if (stages.length === 0) return null;
  const drivable = stages.every((s) => s.status === "ready" && s.plan?.parts.length && s.plan.parts.every((p) => p.kind === "drive"));
  if (!drivable) return null;

  const points = [stages[0].from, ...stages.map((s) => s.to)];
  const links: RouteLink[] = [];
  for (let first = 0; first < points.length - 1; first += STOPS_PER_LINK + 1) {
    const last = Math.min(first + STOPS_PER_LINK + 1, points.length - 1);
    const params = new URLSearchParams({
      api: "1",
      origin: point(points[first]),
      destination: point(points[last]),
      travelmode: "driving",
    });
    const between = points.slice(first + 1, last);
    if (between.length) params.set("waypoints", between.map(point).join("|"));
    links.push({ href: `https://www.google.com/maps/dir/?${params}`, from: first, to: last });
  }
  return links;
}
