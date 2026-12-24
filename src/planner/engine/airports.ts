import raw from "@/planner/data/airports.json";
import { type Coord, haversineKm } from "@/planner/lib/geo";

// Airports with scheduled passenger flights, from OurAirports (see scripts/build-airports.mjs).
type AirportRow = [iata: string, name: string, city: string, country: string, lat: number, lng: number, size: number];

export type Airport = {
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  large: boolean;
  gateway: boolean;
};

// Indian airports with regular scheduled international passenger flights (mid-2026). Many others are named
// "International" or are customs airports without such flights, e.g. Vadodara, Bhopal, Shirdi. Review once flight data is in.
const INDIA_GATEWAYS = new Set([
  "AMD", "ATQ", "BBI", "BLR", "BOM", "CCJ", "CCU", "CJB", "CNN", "COK", "DEL", "GAU", "GOI", "GOX", "HYD",
  "IDR", "IXC", "IXE", "IXM", "JAI", "LKO", "MAA", "NAG", "PNQ", "STV", "TRV", "TRZ", "VGA", "VNS", "VTZ",
]);

// Listed as scheduled in the source data but closed to passenger flights: Ta'izz, Yemen, since 2015.
const CLOSED = new Set(["TAI"]);

const airports: Airport[] = (raw as AirportRow[]).filter(([iata]) => !CLOSED.has(iata)).map(([iata, name, city, country, lat, lng, size]) => ({
  iata,
  name,
  city,
  country,
  lat,
  lng,
  large: size === 2,
  gateway: country === "IN" ? INDIA_GATEWAYS.has(iata) : size === 2 || /international/i.test(name),
}));
const byCode = new Map(airports.map((a) => [a.iata, a]));

export const airportByCode = (iata: string) => byCode.get(iata.toUpperCase());

// Nearby airports, nearest first, with large airports given a head start since they have more flights.
export function airportsNear(point: Coord, radiusKm = 200, limit = 4): (Airport & { km: number })[] {
  return airports
    .map((a) => ({ ...a, km: haversineKm(point, a) }))
    .filter((a) => a.km <= radiusKm)
    .sort((a, b) => a.km - (a.large ? 40 : 0) - (b.km - (b.large ? 40 : 0)))
    .slice(0, limit);
}

// The country of the nearest airport: a good stand-in for "which country is this place in" when we were not told.
export function countryAt(point: Coord): string {
  let best: Airport | null = null;
  let bestKm = Infinity;
  for (const a of airports) {
    const km = haversineKm(point, a);
    if (km < bestKm) {
      bestKm = km;
      best = a;
    }
  }
  return best?.country ?? "";
}
