import { describe, expect, it } from "vitest";
import type { Place } from "./journey";
import type { Stage } from "./plan";
import { googleRouteLinks } from "./route-links";

const place = (i: number): Place => ({ id: `p${i}`, kind: "place", name: `P${i}`, detail: "", lat: 19 + i, lng: 72 + i });
const part = (kind: "drive" | "train" | "flight") => ({ kind, from: { name: "", lat: 0, lng: 0 }, to: { name: "", lat: 0, lng: 0 }, distanceKm: 1, durationMin: 1, geometry: [], basis: "road" as const });

function stages(count: number, kinds: ("drive" | "train" | "flight")[] = []): Stage[] {
  return Array.from({ length: count }, (_, i) => ({
    key: `${i}`,
    index: i,
    from: place(i),
    to: place(i + 1),
    requested: "car",
    straightKm: 1,
    status: "ready",
    mode: "car",
    distanceKm: 1,
    durationMin: 1,
    geometry: [],
    plan: { parts: [part(kinds[i] ?? "drive")] } as unknown as Stage["plan"],
  }));
}

const params = (href: string) => new URL(href).searchParams;

describe("googleRouteLinks", () => {
  it("makes one link with every stop for a short drive", () => {
    const [link, ...rest] = googleRouteLinks(stages(3))!;
    expect(rest).toHaveLength(0);
    expect(params(link.href).get("origin")).toBe("19,72");
    expect(params(link.href).get("destination")).toBe("22,75");
    expect(params(link.href).get("waypoints")).toBe("20,73|21,74");
    expect(params(link.href).get("travelmode")).toBe("driving");
  });

  it("splits a long journey into parts of at most three stops, each starting where the last ended", () => {
    const links = googleRouteLinks(stages(9))!;
    expect(links.map((l) => [l.from, l.to])).toEqual([[0, 4], [4, 8], [8, 9]]);
    for (const l of links) expect((params(l.href).get("waypoints") ?? "").split("|").filter(Boolean).length).toBeLessThanOrEqual(3);
    expect(params(links[1].href).get("origin")).toBe(params(links[0].href).get("destination"));
  });

  it("offers nothing when a stage goes by train or air, or is not planned yet", () => {
    expect(googleRouteLinks(stages(3, ["drive", "train"]))).toBeNull();
    expect(googleRouteLinks(stages(2, ["flight"]))).toBeNull();
    const pending = stages(2);
    pending[1] = { ...pending[1], status: "pending", plan: null };
    expect(googleRouteLinks(pending)).toBeNull();
    expect(googleRouteLinks([])).toBeNull();
  });
});
