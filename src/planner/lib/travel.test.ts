import { describe, expect, it } from "vitest";
import { ESTIMATE, estimateFlight, flightMinutes, formatDistance, formatDuration } from "./travel";

const mumbai = { lat: 19.076, lng: 72.8777 };
const delhi = { lat: 28.6139, lng: 77.209 };

describe("estimateFlight", () => {
  it("flies the straight line and adds take-off and landing time", () => {
    const leg = estimateFlight(mumbai, delhi);
    expect(leg.distanceKm).toBeCloseTo(1150, -1);
    expect(leg.durationMin).toBeGreaterThan(ESTIMATE.flightOverheadMin + 80);
    expect(leg.durationMin).toBeLessThan(ESTIMATE.flightOverheadMin + 100);
  });

  it("matches the per-kilometre flight time", () => {
    expect(flightMinutes(750)).toBe(ESTIMATE.flightOverheadMin + 60);
  });
});

describe("formatting", () => {
  it("formats distances for reading", () => {
    expect(formatDistance(0.45)).toBe("450 m");
    expect(formatDistance(7.25)).toBe("7.3 km");
    expect(formatDistance(1234.4)).toBe("1,234 km");
  });

  it("formats durations for reading", () => {
    expect(formatDuration(0.2)).toBe("1 min");
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(135)).toBe("2 h 15 min");
    expect(formatDuration(60 * 39 + 20)).toBe("39 h 20 min");
    expect(formatDuration(60 * 122)).toBe("5 d 2 h");
  });
});
