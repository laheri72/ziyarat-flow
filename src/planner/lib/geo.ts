export type Coord = { lat: number; lng: number };
export type LngLat = [number, number];

const EARTH_RADIUS_KM = 6371.0088;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

export function haversineKm(a: Coord, b: Coord): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const toLngLat = (c: Coord): LngLat => [c.lng, c.lat];
export const fromLngLat = ([lng, lat]: LngLat): Coord => ({ lat, lng });

export function polylineLengthKm(line: Coord[]): number {
  let total = 0;
  for (let i = 1; i < line.length; i++) total += haversineKm(line[i - 1], line[i]);
  return total;
}

// Points along the great circle between a and b, used to draw flight stages.
export function greatCircle(a: Coord, b: Coord, segments = 64): Coord[] {
  const φ1 = toRad(a.lat), λ1 = toRad(a.lng);
  const φ2 = toRad(b.lat), λ2 = toRad(b.lng);
  const δ = haversineKm(a, b) / EARTH_RADIUS_KM;
  if (δ === 0) return [a, b];
  const points: Coord[] = [];
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const A = Math.sin((1 - f) * δ) / Math.sin(δ);
    const B = Math.sin(f * δ) / Math.sin(δ);
    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
    const z = A * Math.sin(φ1) + B * Math.sin(φ2);
    points.push({ lat: toDeg(Math.atan2(z, Math.hypot(x, y))), lng: toDeg(Math.atan2(y, x)) });
  }
  return points;
}

export type PolylineHit = {
  distanceKm: number;
  index: number; // start of the nearest segment
  point: Coord;
};

// Shortest distance from p to a polyline, using a local flat projection centred on p.
export function distanceToPolyline(p: Coord, line: Coord[]): PolylineHit {
  const kx = (EARTH_RADIUS_KM * Math.PI) / 180 * Math.cos(toRad(p.lat));
  const ky = (EARTH_RADIUS_KM * Math.PI) / 180;
  const proj = (c: Coord) => [(c.lng - p.lng) * kx, (c.lat - p.lat) * ky] as const;

  let best: PolylineHit = { distanceKm: Infinity, index: 0, point: line[0] };
  if (line.length === 1) return { distanceKm: haversineKm(p, line[0]), index: 0, point: line[0] };

  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = proj(line[i]);
    const [bx, by] = proj(line[i + 1]);
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < best.distanceKm) {
      best = {
        distanceKm: d,
        index: i,
        point: {
          lat: line[i].lat + t * (line[i + 1].lat - line[i].lat),
          lng: line[i].lng + t * (line[i + 1].lng - line[i].lng),
        },
      };
    }
  }
  return best;
}

export type Bounds = { minLat: number; minLng: number; maxLat: number; maxLng: number };

export function boundsOf(points: Coord[]): Bounds | null {
  if (points.length === 0) return null;
  const b: Bounds = { minLat: Infinity, minLng: Infinity, maxLat: -Infinity, maxLng: -Infinity };
  for (const p of points) {
    b.minLat = Math.min(b.minLat, p.lat);
    b.maxLat = Math.max(b.maxLat, p.lat);
    b.minLng = Math.min(b.minLng, p.lng);
    b.maxLng = Math.max(b.maxLng, p.lng);
  }
  return b;
}

export function expandBounds(b: Bounds, km: number): Bounds {
  const dLat = km / 111.32;
  const midLat = (b.minLat + b.maxLat) / 2;
  const dLng = km / (111.32 * Math.max(0.05, Math.cos(toRad(midLat))));
  return {
    minLat: b.minLat - dLat,
    maxLat: b.maxLat + dLat,
    minLng: b.minLng - dLng,
    maxLng: b.maxLng + dLng,
  };
}

export const inBounds = (p: Coord, b: Bounds) =>
  p.lat >= b.minLat && p.lat <= b.maxLat && p.lng >= b.minLng && p.lng <= b.maxLng;

// Douglas–Peucker simplification with a tolerance in kilometres.
export function simplify(line: Coord[], toleranceKm: number): Coord[] {
  if (line.length <= 2) return line;
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop()!;
    let maxD = 0, idx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = distanceToPolyline(line[i], [line[start], line[end]]).distanceKm;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (idx !== -1 && maxD > toleranceKm) {
      keep[idx] = 1;
      stack.push([start, idx], [idx, end]);
    }
  }
  return line.filter((_, i) => keep[i]);
}
