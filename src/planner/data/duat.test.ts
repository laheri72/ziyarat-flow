import { describe, expect, it } from "vitest";
import { DUAT, ordinal, ordinalList } from "@/planner/lib/duat";
import { MAZAARS, getMazaar } from "@/planner/lib/mazaars";

describe("the 52 Du'aat", () => {
  it("lists every Dai once, in order", () => {
    expect(DUAT.map((d) => d.number)).toEqual(Array.from({ length: 52 }, (_, i) => i + 1));
  });

  it("links only to mazaars that exist", () => {
    expect(DUAT.filter((d) => d.mazaarId && !getMazaar(d.mazaarId)).map((d) => d.number)).toEqual([]);
  });

  it("explains every Dai without a mapped mazaar", () => {
    expect(DUAT.filter((d) => !d.mazaarId && !d.note).map((d) => d.number)).toEqual([]);
  });

  it("agrees with each mazaar's list of Du'aat", () => {
    for (const m of MAZAARS) {
      expect(m.duat).toEqual(DUAT.filter((d) => d.mazaarId === m.id).map((d) => d.number));
    }
  });
});

describe("ordinals", () => {
  it("writes English ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 52].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "52nd",
    ]);
    expect(ordinalList([31, 32, 48])).toBe("31st, 32nd and 48th");
    expect(ordinalList([3])).toBe("3rd");
  });
});
