import { describe, expect, it } from "vitest";
import { boundsOf, distanceToPolyline, expandBounds, greatCircle, haversineKm, inBounds, polylineLengthKm, simplify } from "./geo";

const mumbai = { lat: 19.076, lng: 72.8777 };
const burhanpur = { lat: 21.3105, lng: 76.2289 };
const london = { lat: 51.5074, lng: -0.1278 };
const newYork = { lat: 40.7128, lng: -74.006 };

describe("haversineKm", () => {
  it("is zero for the same point", () => {
    expect(haversineKm(mumbai, mumbai)).toBe(0);
  });

  it("matches known great-circle distances", () => {
    expect(haversineKm(london, newYork)).toBeCloseTo(5570, -1);
    expect(haversineKm(mumbai, burhanpur)).toBeGreaterThan(420);
    expect(haversineKm(mumbai, burhanpur)).toBeLessThan(440);
  });

  it("is symmetric", () => {
    expect(haversineKm(mumbai, london)).toBeCloseTo(haversineKm(london, mumbai), 9);
  });
});

describe("greatCircle", () => {
  it("starts and ends at the endpoints", () => {
    const arc = greatCircle(london, newYork, 32);
    expect(arc).toHaveLength(33);
    expect(arc[0].lat).toBeCloseTo(london.lat, 6);
    expect(arc[32].lng).toBeCloseTo(newYork.lng, 6);
  });

  it("has the same length as the direct distance", () => {
    expect(polylineLengthKm(greatCircle(london, newYork, 128))).toBeCloseTo(haversineKm(london, newYork), 0);
  });

  it("bows towards the pole on long east-west routes", () => {
    const mid = greatCircle(london, newYork, 2)[1];
    expect(mid.lat).toBeGreaterThan(Math.max(london.lat, newYork.lat));
  });
});

describe("distanceToPolyline", () => {
  const line = [
    { lat: 20, lng: 72 },
    { lat: 20, lng: 74 },
  ];

  it("measures perpendicular distance to a segment", () => {
    const hit = distanceToPolyline({ lat: 20.1, lng: 73 }, line);
    expect(hit.distanceKm).toBeCloseTo(11.1, 0);
    expect(hit.point.lng).toBeCloseTo(73, 3);
  });

  it("measures to the nearest endpoint beyond the segment", () => {
    const hit = distanceToPolyline({ lat: 20, lng: 75 }, line);
    expect(hit.distanceKm).toBeCloseTo(haversineKm({ lat: 20, lng: 75 }, { lat: 20, lng: 74 }), 0);
  });

  it("reports which segment is nearest", () => {
    const path = [...line, { lat: 22, lng: 74 }];
    expect(distanceToPolyline({ lat: 21, lng: 74.1 }, path).index).toBe(1);
  });
});

describe("bounds", () => {
  it("contains every point and grows by the requested distance", () => {
    const b = boundsOf([mumbai, burhanpur])!;
    expect(inBounds(mumbai, b)).toBe(true);
    const grown = expandBounds(b, 50);
    expect(inBounds({ lat: b.maxLat + 0.4, lng: b.maxLng }, grown)).toBe(true);
    expect(inBounds({ lat: b.maxLat + 0.6, lng: b.maxLng }, grown)).toBe(false);
  });

  it("is null for no points", () => {
    expect(boundsOf([])).toBeNull();
  });
});

describe("simplify", () => {
  it("drops points that sit on a straight line", () => {
    const line = Array.from({ length: 50 }, (_, i) => ({ lat: 20, lng: 72 + i * 0.01 }));
    expect(simplify(line, 0.05)).toHaveLength(2);
  });

  it("keeps real corners", () => {
    const line = [
      { lat: 20, lng: 72 },
      { lat: 20, lng: 73 },
      { lat: 21, lng: 73 },
    ];
    expect(simplify(line, 0.5)).toHaveLength(3);
  });
});
