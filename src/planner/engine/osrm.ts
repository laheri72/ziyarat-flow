import { z } from "zod";
import { type Coord, polylineLengthKm, simplify } from "@/planner/lib/geo";
import { type Matrix, NoRouteError, type RoadLeg } from "./types";

// Free public OSRM servers (car profile), which answer the same questions with the same data.
const HOSTS = [
  "https://routing.openstreetmap.de/routed-car",
  "https://router.project-osrm.org",
];
const MAX_CONCURRENT = 2;
const TIMEOUT_MS = 15000;
// Answers usually take about a second, but a server sometimes stalls on a request it would answer at once if asked
// again. If the first has not answered by then, the second is asked too and the first answer wins ("hedging"), so a
// stall costs a few seconds instead of up to TIMEOUT_MS, and a slow day still gets answers rather than errors.
export const HEDGE_AFTER_MS = 2500;

// At most MAX_CONCURRENT requests to each server at once, to stay within the public servers' fair use. Counted per
// server, so requests stuck on a stalled one never hold up the other.
const slots = new Map(HOSTS.map((host) => [host, { active: 0, queue: [] as (() => void)[] }]));

async function limited<T>(host: string, task: () => Promise<T>): Promise<T> {
  const s = slots.get(host)!;
  if (s.active >= MAX_CONCURRENT) await new Promise<void>((resolve) => s.queue.push(resolve));
  s.active++;
  try {
    return await task();
  } finally {
    s.active--;
    s.queue.shift()?.();
  }
}

async function ask(host: string, path: string, cancel: AbortSignal): Promise<unknown> {
  const res = await limited(host, () =>
    fetch(`${host}${path}`, {
      signal: AbortSignal.any([cancel, AbortSignal.timeout(TIMEOUT_MS)]),
    }),
  );
  const body: unknown = await res.json().catch(() => null);
  const code = (body as { code?: string } | null)?.code;
  if (code === "NoRoute" || code === "NoSegment") throw new NoRouteError(code);
  if (!res.ok || code !== "Ok") throw new Error(`OSRM ${res.status} ${code ?? ""}`.trim());
  return body;
}

// The first server, then the next one if it fails or is still thinking after HEDGE_AFTER_MS. The first good answer
// wins and the other request is cancelled. "No route" is an answer, not a failure, so it ends the search too.
function osrm(path: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const cancel = new AbortController();
    let next = 0;
    let running = 0;
    let settled = false;
    let lastError: unknown;
    let hedge: ReturnType<typeof setTimeout> | undefined;

    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(hedge);
      cancel.abort();
      done();
    };
    const start = () => {
      if (settled || next >= HOSTS.length) return;
      const host = HOSTS[next++];
      running++;
      if (next < HOSTS.length) hedge = setTimeout(start, HEDGE_AFTER_MS);
      ask(host, path, cancel.signal).then(
        (body) => finish(() => resolve(body)),
        (error) => {
          running--;
          if (error instanceof NoRouteError) return finish(() => reject(error));
          lastError = error;
          if (next < HOSTS.length) {
            clearTimeout(hedge);
            start();
          } else if (running === 0) {
            finish(() => reject(lastError));
          }
        },
      );
    };
    start();
  });
}

const fmt = (c: Coord) => `${c.lng.toFixed(5)},${c.lat.toFixed(5)}`;

const RouteResponse = z.object({
  routes: z
    .array(
      z.object({
        distance: z.number(),
        duration: z.number(),
        geometry: z.object({ coordinates: z.array(z.tuple([z.number(), z.number()])) }),
      }),
    )
    .min(1),
});

export async function routeLeg(from: Coord, to: Coord): Promise<RoadLeg> {
  const body = await osrm(
    `/route/v1/driving/${fmt(from)};${fmt(to)}?overview=full&geometries=geojson&alternatives=false&steps=false`,
  );
  const route = RouteResponse.parse(body).routes[0];
  const line = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const tolerance = Math.max(0.02, polylineLengthKm(line) / 25000);
  return {
    distanceKm: route.distance / 1000,
    durationMin: route.duration / 60,
    geometry: simplify(line, tolerance).map((c) => [+c.lng.toFixed(5), +c.lat.toFixed(5)]),
  };
}

const TableResponse = z.object({
  distances: z.array(z.array(z.number().nullable())),
  durations: z.array(z.array(z.number().nullable())),
});

export async function matrix(origins: Coord[], destinations: Coord[]): Promise<Matrix> {
  const points = [...origins, ...destinations];
  const sources = origins.map((_, i) => i).join(";");
  const targets = destinations.map((_, i) => origins.length + i).join(";");
  const body = await osrm(
    `/table/v1/driving/${points.map(fmt).join(";")}?annotations=distance,duration&sources=${sources}&destinations=${targets}`,
  );
  const parsed = TableResponse.parse(body);
  return {
    distanceKm: parsed.distances.map((row) => row.map((v) => (v === null ? null : v / 1000))),
    durationMin: parsed.durations.map((row) => row.map((v) => (v === null ? null : v / 60))),
  };
}
