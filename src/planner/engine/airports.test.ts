import { describe, expect, it } from "vitest";
import { airportByCode, airportsNear, countryAt } from "./airports";

describe("airportsNear", () => {
  it("finds the main airport first", () => {
    expect(airportsNear({ lat: 19.055, lng: 72.8692 })[0].iata).toBe("BOM");
    expect(airportsNear({ lat: 25.2048, lng: 55.2708 })[0].iata).toBe("DXB");
  });

  it("stays within the radius", () => {
    expect(airportsNear({ lat: 19.055, lng: 72.8692 }, 50).every((a) => a.km <= 50)).toBe(true);
  });
});

describe("gateway airports", () => {
  it("marks Indian airports by whether they have international flights, not by name", () => {
    expect(airportByCode("AMD")?.gateway).toBe(true);
    expect(airportByCode("STV")?.gateway).toBe(true);
    expect(airportByCode("BOM")?.gateway).toBe(true);
    expect(airportByCode("BDQ")?.gateway).toBe(false);
    expect(airportByCode("SAG")?.gateway).toBe(false);
  });

  it("treats large or international airports abroad as gateways", () => {
    expect(airportByCode("DXB")?.gateway).toBe(true);
    expect(airportByCode("KHI")?.gateway).toBe(true);
  });
});

describe("countryAt", () => {
  it("names the country of a place", () => {
    expect(countryAt({ lat: 23.0225, lng: 72.5714 })).toBe("IN");
    expect(countryAt({ lat: 15.3539, lng: 44.2059 })).toBe("YE");
    expect(countryAt({ lat: 24.8607, lng: 67.0011 })).toBe("PK");
  });
});

describe("closed airports", () => {
  it("never offers Ta'izz", () => {
    expect(airportByCode("TAI")).toBeUndefined();
    expect(airportsNear({ lat: 13.3, lng: 43.9 }, 300, 10).map((a) => a.iata)).not.toContain("TAI");
  });
});

describe("airportByCode", () => {
  it("looks up airports in any case", () => {
    expect(airportByCode("amd")?.city).toMatch(/Ahmedabad/);
  });
});
