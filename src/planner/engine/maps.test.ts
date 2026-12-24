import { afterEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  osrm: { routeLeg: vi.fn(), matrix: vi.fn() },
  photon: { searchPlaces: vi.fn(), reversePlace: vi.fn() },
}));
vi.mock("./osrm", () => fake.osrm);
vi.mock("./photon", () => fake.photon);

import { cached, matrix, routeLeg, searchPlaces } from "./maps";

const A = { lat: 19, lng: 72.8 };
const B = { lat: 21.5, lng: 72.95 };

afterEach(() => vi.resetAllMocks());

describe("maps", () => {
  it("asks OSRM for routes and serves repeats from the cache", async () => {
    fake.osrm.routeLeg.mockResolvedValue({ distanceKm: 1 });
    expect(await routeLeg(A, B)).toEqual({ distanceKm: 1 });
    await routeLeg(A, B);
    expect(fake.osrm.routeLeg).toHaveBeenCalledTimes(1);
  });

  it("asks OSRM for distance tables", async () => {
    fake.osrm.matrix.mockResolvedValue({ distanceKm: [[1]], durationMin: [[1]] });
    expect((await matrix([A], [B])).distanceKm).toEqual([[1]]);
  });

  it("asks Photon for places", async () => {
    fake.photon.searchPlaces.mockResolvedValue([{ name: "Surat" }]);
    expect(await searchPlaces("Surat")).toEqual([{ name: "Surat" }]);
  });

  it("forgets a failed lookup so the next call asks again", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce("ok");
    await expect(cached("k", load)).rejects.toThrow("down");
    await Promise.resolve();
    expect(await cached("k", load)).toBe("ok");
  });
});
