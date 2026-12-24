import { describe, expect, it } from "vitest";
import { MAZAARS } from "@/planner/lib/mazaars";
import { haversineKm } from "@/planner/lib/geo";
import { normalize } from "@/planner/lib/search";

// Coarse country boxes [minLat, maxLat, minLng, maxLng] to catch swapped or mistyped coordinates.
const COUNTRY_BOX: Record<string, [number, number, number, number]> = {
  IN: [6, 36, 68, 98],
  PK: [23, 37.5, 60, 78],
  YE: [12, 19.5, 42, 54],
  EG: [22, 32, 24.5, 37],
  IQ: [29, 37.5, 38.5, 49],
  SY: [32, 37.5, 35.5, 42.5],
  SA: [16, 32.5, 34.5, 56],
  IR: [25, 40, 44, 63.5],
  KE: [-5, 5, 33.5, 42],
  TZ: [-12, -1, 29, 41],
  AE: [22.5, 26.5, 51, 56.5],
  OM: [16.5, 26.5, 52, 60],
  LK: [5.8, 10, 79.5, 82],
  BD: [20.5, 26.7, 88, 92.7],
  PS: [31.2, 32.6, 34.2, 35.6],
  IL: [29.4, 33.4, 34.2, 35.9],
  JO: [29, 33.5, 34.8, 39.5],
  TN: [30, 37.6, 7.5, 11.7],
  MG: [-26, -11.9, 43, 50.6],
};

describe("mazaar dataset", () => {
  it("is not empty", () => {
    expect(MAZAARS.length).toBeGreaterThan(0);
  });

  it("has unique ids", () => {
    const ids = MAZAARS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("places every mazaar inside its country", () => {
    const outside = MAZAARS.filter((m) => {
      const box = COUNTRY_BOX[m.countryCode];
      return box && !(m.lat >= box[0] && m.lat <= box[1] && m.lng >= box[2] && m.lng <= box[3]);
    }).map((m) => `${m.id} (${m.countryCode} ${m.lat}, ${m.lng})`);
    expect(outside).toEqual([]);
  });

  it("has no duplicate entries", () => {
    const dupes: string[] = [];
    MAZAARS.forEach((a, i) =>
      MAZAARS.slice(i + 1).forEach((b) => {
        if (normalize(a.name) === normalize(b.name) && haversineKm(a, b) < 1) dupes.push(`${a.id} / ${b.id}`);
      }),
    );
    expect(dupes).toEqual([]);
  });
});
