import { beforeEach, describe, expect, it, vi } from "vitest";
import { type Coord, haversineKm } from "@/planner/lib/geo";
import type { PlannedStage } from "@/planner/lib/stage";

// No network in tests: every road is a straight line at 60 km/h, and nothing is cached between tests.
const roads = vi.hoisted(() => ({ missing: false }));
vi.mock("./maps", async () => {
  const { NoRouteError } = await import("./types");
  return {
    NoRouteError,
    cached: <T>(_key: string, load: () => Promise<T>) => load(),
    routeLeg: async (from: Coord, to: Coord) => {
      if (roads.missing) throw new NoRouteError("NoRoute");
      const km = haversineKm(from, to);
      return { distanceKm: km, durationMin: km, geometry: [[from.lng, from.lat], [to.lng, to.lat]] };
    },
  };
});

const { planStage } = await import("./stage");

const MUMBAI = { name: "Mumbai", lat: 19.055, lng: 72.8692 };
const SANAA = { name: "Sana'a", lat: 15.3539, lng: 44.2059 };
const ADEN = { name: "Aden", lat: 12.7855, lng: 45.0187 };
const JEDDAH = { name: "Jeddah", lat: 21.5433, lng: 39.1728 };

const flights = (s: PlannedStage) => s.parts.filter((p) => p.kind === "flight").map((p) => `${p.flight?.from}-${p.flight?.to}`);

beforeEach(() => {
  roads.missing = false;
});

const SURAT = { name: "Surat", lat: 21.1702, lng: 72.8311 };
const DELHI = { name: "Delhi", lat: 28.6139, lng: 77.209 };
const AHMEDABAD = { name: "Ahmedabad", lat: 23.0225, lng: 72.5714 };
const DUBAI = { name: "Dubai", lat: 25.2048, lng: 55.2708 };

describe("choosing how to travel", () => {
  it("flies between countries, whatever was asked", async () => {
    const s = await planStage({ from: MUMBAI, to: DUBAI, fromCountry: "IN", toCountry: "AE", mode: "train" });
    expect(s.mode).toBe("flight");
    expect(s.crossBorder).toBe(true);
    expect(s.available).toMatchObject({ car: false, bus: false, train: false });
    expect(flights(s)).toHaveLength(1);
    expect(s.notes[0]).toMatch(/no way to go by train between India and United Arab Emirates/);
  });

  it("keeps short hops on the ground when choosing the fastest", async () => {
    const s = await planStage({ from: MUMBAI, to: SURAT, fromCountry: "IN", toCountry: "IN", mode: "auto" });
    expect(["car", "train"]).toContain(s.mode);
    expect(s.available.flight).toBe(false);
  });

  it("weighs a flight once the ground journey would take more than 8 hours", async () => {
    const s = await planStage({ from: MUMBAI, to: DELHI, fromCountry: "IN", toCountry: "IN", mode: "auto" });
    expect(s.available.flight).toBe(true);
    expect(s.mode).toBe("flight");
  });

  it("drives when no train runs, and says why", async () => {
    const s = await planStage({ from: MUMBAI, to: { name: "Sea", lat: 15, lng: 68 }, fromCountry: "IN", toCountry: "IN", mode: "train" });
    expect(s.mode).toBe("car");
    expect(s.notes).toContain("No direct train runs between stations near these places; planned by car.");
  });

  it("drives when a flight is not worth it, and says why", async () => {
    const s = await planStage({ from: MUMBAI, to: SURAT, fromCountry: "IN", toCountry: "IN", mode: "flight" });
    expect(s.mode).toBe("car");
    expect(s.notes).toContain("There is no flight worth taking between these places; planned by car.");
  });

  it("reports a missing road instead of inventing one", async () => {
    roads.missing = true;
    const s = await planStage({ from: MUMBAI, to: SURAT, fromCountry: "IN", toCountry: "IN", mode: "car" });
    expect(s.noRoute).toBe(true);
    expect(s.parts).toHaveLength(0);
    expect(s.notes).toContain("No road route was found between these places.");
  });

  it("warns about drives over 8 hours", async () => {
    const s = await planStage({ from: MUMBAI, to: DELHI, fromCountry: "IN", toCountry: "IN", mode: "car" });
    expect(s.notes.some((n) => n.startsWith("Long drive"))).toBe(true);
  });

  it("makes bus journeys a quarter slower than the car on the same road", async () => {
    const car = await planStage({ from: MUMBAI, to: SURAT, fromCountry: "IN", toCountry: "IN", mode: "car" });
    const bus = await planStage({ from: MUMBAI, to: SURAT, fromCountry: "IN", toCountry: "IN", mode: "bus" });
    expect(bus.distanceKm).toBeCloseTo(car.distanceKm);
    expect(bus.durationMin).toBeCloseTo(car.durationMin * 1.25);
  });
});

describe("trains and airports the traveller chose", () => {
  it("uses the chosen train", async () => {
    const first = await planStage({ from: MUMBAI, to: AHMEDABAD, fromCountry: "IN", toCountry: "IN", mode: "train" });
    expect(first.trains.length).toBeGreaterThan(1);
    const other = first.trains[1].number;
    const s = await planStage({ from: MUMBAI, to: AHMEDABAD, fromCountry: "IN", toCountry: "IN", mode: "train", train: other });
    expect(s.parts.find((p) => p.kind === "train")?.train?.number).toBe(other);
    expect(s.waitMin).toBe(20);
  });

  it("uses the chosen departure airport", async () => {
    const first = await planStage({ from: MUMBAI, to: DUBAI, fromCountry: "IN", toCountry: "AE", mode: "flight" });
    const other = first.airports!.from.find((a) => a.iata !== "BOM")!.iata;
    const s = await planStage({ from: MUMBAI, to: DUBAI, fromCountry: "IN", toCountry: "AE", mode: "flight", fromAirport: other });
    expect(flights(s)[0].startsWith(`${other}-`)).toBe(true);
  });

  it("totals every part plus the waiting time", async () => {
    const s = await planStage({ from: MUMBAI, to: DUBAI, fromCountry: "IN", toCountry: "AE", mode: "flight" });
    const parts = s.parts.reduce((t, p) => t + p.durationMin, 0);
    expect(s.durationMin).toBeCloseTo(parts + s.waitMin);
  });
});

describe("flights to Yemen", () => {
  it("connects through a hub from India, never flying direct", async () => {
    const s = await planStage({ from: MUMBAI, to: SANAA, fromCountry: "IN", toCountry: "YE", mode: "auto" });
    expect(s.mode).toBe("flight");
    const legs = flights(s);
    expect(legs).toHaveLength(2);
    expect(legs[0].startsWith("BOM-")).toBe(true);
    const hub = legs[0].split("-")[1];
    expect(["JED", "RUH", "DMM", "MCT", "KWI", "ADD", "CAI", "AMM", "JIB"]).toContain(hub);
    expect(legs[1]).toBe(`${hub}-SAH`);
    expect(s.notes.join(" ")).toMatch(/no regular direct flights between India and Yemen/);
    expect(s.notes.join(" ")).toMatch(/Mumbai–Aden/);
    expect(s.notes.join(" ")).toMatch(/Yemeni entry permission/);
  });

  it("adds three hours to change planes", async () => {
    const s = await planStage({ from: MUMBAI, to: SANAA, fromCountry: "IN", toCountry: "YE", mode: "flight" });
    expect(s.waitMin).toBe(180 + 180); // international airport time + connection
  });

  it("lands only at airports with current flights", async () => {
    const s = await planStage({ from: MUMBAI, to: SANAA, fromCountry: "IN", toCountry: "YE", mode: "flight" });
    expect(s.airports?.to.map((a) => a.iata).sort()).toEqual(["ADE", "GXF", "SAH"]);
  });

  it("honours the connecting city and arrival airport the traveller chose", async () => {
    const s = await planStage({ from: MUMBAI, to: SANAA, fromCountry: "IN", toCountry: "YE", mode: "flight", via: "CAI", toAirport: "ADE" });
    expect(flights(s)).toEqual(["BOM-CAI", "CAI-ADE"]);
    expect(s.airports?.via.map((a) => a.iata)).toContain("JED");
  });

  it("flies direct from a hub country", async () => {
    const s = await planStage({ from: JEDDAH, to: ADEN, fromCountry: "SA", toCountry: "YE", mode: "auto" });
    expect(flights(s)).toEqual(["JED-ADE"]);
    expect(s.waitMin).toBe(180);
    expect(s.notes.join(" ")).not.toMatch(/connection/);
  });

  it("works the other way, out of Yemen", async () => {
    const s = await planStage({ from: ADEN, to: MUMBAI, fromCountry: "YE", toCountry: "IN", mode: "auto" });
    const legs = flights(s);
    expect(legs).toHaveLength(2);
    expect(legs[0].startsWith("ADE-")).toBe(true);
    expect(legs[1].endsWith("-BOM")).toBe(true);
  });

  it("explains why a car journey to Yemen is planned as a flight", async () => {
    const s = await planStage({ from: MUMBAI, to: SANAA, fromCountry: "IN", toCountry: "YE", mode: "car" });
    expect(s.mode).toBe("flight");
    expect(s.notes[0]).toMatch(/overland to Yemen through Oman or Saudi Arabia/);
  });

  it("offers no flights within Yemen", async () => {
    const s = await planStage({ from: ADEN, to: SANAA, fromCountry: "YE", toCountry: "YE", mode: "flight" });
    expect(s.available.flight).toBe(false);
    expect(s.mode).toBe("car");
  });
});
