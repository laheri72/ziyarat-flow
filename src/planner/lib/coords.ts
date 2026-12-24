import type { Coord } from "./geo";

// Coordinates travel in URLs as "lng,lat;lng,lat", matching OSRM's convention.
export const encodeCoords = (points: Coord[]) =>
  points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");

export function decodeCoords(value: string | null, max: number): Coord[] | null {
  if (!value) return null;
  const parts = value.split(";");
  if (parts.length === 0 || parts.length > max) return null;
  const points: Coord[] = [];
  for (const part of parts) {
    const [lng, lat] = part.split(",").map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    points.push({ lat, lng });
  }
  return points;
}
