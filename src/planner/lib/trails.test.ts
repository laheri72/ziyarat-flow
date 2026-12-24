import { describe, expect, it } from "vitest";
import { MAZAARS, getMazaar } from "./mazaars";
import { TRAILS, getTrail } from "./trails";

describe("trails", () => {
  it("only name mazaars that exist, each once", () => {
    for (const t of TRAILS) {
      expect(t.mazaarIds.every((id) => getMazaar(id))).toBe(true);
      expect(new Set(t.mazaarIds).size).toBe(t.mazaarIds.length);
    }
  });

  it("have unique ids that can be looked up", () => {
    expect(new Set(TRAILS.map((t) => t.id)).size).toBe(TRAILS.length);
    for (const t of TRAILS) expect(getTrail(t.id)).toBe(t);
  });

  it("cover every mazaar holding Du'aat in India and in Yemen", () => {
    for (const [id, code] of [["duat-india", "IN"], ["duat-yemen", "YE"]]) {
      const expected = MAZAARS.filter((m) => m.countryCode === code && m.duat.length).map((m) => m.id).sort();
      expect([...getTrail(id)!.mazaarIds].sort()).toEqual(expected);
    }
  });

  it("include a trail for every Indian region with at least two mazaraat", () => {
    const regions = new Set(MAZAARS.filter((m) => m.countryCode === "IN").map((m) => m.region));
    for (const region of regions) {
      const count = MAZAARS.filter((m) => m.countryCode === "IN" && m.region === region).length;
      expect(TRAILS.some((t) => t.title === `All mazaraat in ${region}`)).toBe(count >= 2);
    }
  });
});
