import { type Coord, haversineKm } from "./geo";

export const TRAVEL_MODES = ["car", "bus", "train", "flight"] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];
export type JourneyMode = TravelMode | "mixed";

export const MODE_LABEL: Record<TravelMode, string> = {
  car: "Car",
  bus: "Bus",
  train: "Train",
  flight: "Flight",
};

export const isRoadMode = (mode: TravelMode) => mode === "car" || mode === "bus";

// Assumptions behind every estimate, shown to the traveller on the plan page.
export const ESTIMATE = {
  busTimeFactor: 1.25,
  flightSpeedKmh: 750,
  flightOverheadMin: 40,
  // Changing planes at a hub, including a typical wait for the onward flight.
  connectionMin: 180,
} as const;

// Time in the air and taxiing for a direct flight of this length.
export const flightMinutes = (km: number) => ESTIMATE.flightOverheadMin + (km / ESTIMATE.flightSpeedKmh) * 60;

export function estimateFlight(from: Coord, to: Coord): { distanceKm: number; durationMin: number } {
  const distanceKm = haversineKm(from, to);
  return { distanceKm, durationMin: flightMinutes(distanceKm) };
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString("en-IN")} km`;
}

export function formatDuration(min: number): string {
  const total = Math.max(1, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  if (h >= 100) {
    const d = Math.floor(h / 24);
    const rh = h % 24;
    return rh ? `${d} d ${rh} h` : `${d} d`;
  }
  return m ? `${h} h ${m} min` : `${h} h`;
}
