import { describe, expect, it } from "vitest";
import { stationsNear, trainName, trainsBetween } from "./rail";

const mumbai = { lat: 19.055, lng: 72.8692 };
const surat = { lat: 21.1702, lng: 72.8311 };
const ujjain = { lat: 23.1765, lng: 75.7885 };
const burhanpur = { lat: 21.3089, lng: 76.2297 };

describe("stationsNear", () => {
  it("prefers busy stations close to the place", () => {
    const codes = stationsNear(surat).map((s) => s.code);
    expect(codes[0]).toBe("ST");
  });

  it("finds nothing far from the railway", () => {
    expect(stationsNear({ lat: 15.35, lng: 44.2 })).toEqual([]);
  });
});

describe("trainsBetween", () => {
  const options = trainsBetween(mumbai, surat);

  it("lists direct trains, best door to door first", () => {
    expect(options.length).toBeGreaterThan(3);
    // Ranked by door-to-door time, with up to 90 minutes' grace for trains that run every day.
    const fastest = Math.min(...options.map((o) => o.doorToDoorMin));
    expect(options[0].doorToDoorMin).toBeLessThanOrEqual(fastest + 90);
    expect(new Set(options.map((o) => o.number)).size).toBe(options.length);
  });

  it("gives times, running days and the stops along the way", () => {
    for (const o of options) {
      expect(o.durationMin).toBeGreaterThan(60);
      expect(o.durationMin).toBeLessThan(10 * 60);
      expect(o.days).toBeGreaterThan(0);
      expect(o.departure).toBeLessThan(1440);
      expect(o.stops[0].code).toBe(o.from.code);
      expect(o.stops[o.stops.length - 1].code).toBe(o.to.code);
    }
  });

  it("returns fewer trains on thin routes", () => {
    expect(trainsBetween(ujjain, burhanpur).length).toBeLessThan(options.length);
  });
});

describe("trainName", () => {
  it("restores station codes and spells out short forms", () => {
    expect(trainName("Ndls Tejas Raj")).toBe("NDLS Tejas Rajdhani");
    expect(trainName("Gujrat Sf  Exp")).toBe("Gujrat SF Express");
    expect(trainName("Saurashtra Exp")).toBe("Saurashtra Express");
  });
});
