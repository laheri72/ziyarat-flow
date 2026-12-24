import { z } from "zod";
import type { Place } from "@/planner/lib/journey";

// Photon (komoot) is a free OpenStreetMap geocoder built for search-as-you-type.
const PHOTON = "https://photon.komoot.io";

const Feature = z.object({
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
  properties: z.object({
    osm_type: z.string().optional(),
    osm_id: z.number().optional(),
    osm_value: z.string().optional(),
    name: z.string().optional(),
    city: z.string().optional(),
    district: z.string().optional(),
    county: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    countrycode: z.string().optional(),
  }),
});
const Collection = z.object({ features: z.array(Feature) });

const countryCode = (code?: string) => (code && /^[A-Za-z]{2}$/.test(code) ? { countryCode: code.toUpperCase() } : {});

const PLACE_TYPES = new Set(["city", "town", "village", "suburb", "hamlet", "neighbourhood", "quarter", "municipality", "locality"]);

function toPlace(f: z.infer<typeof Feature>): Place | null {
  const p = f.properties;
  if (!p.name) return null;
  const [lng, lat] = f.geometry.coordinates;
  const parent = p.osm_value === "suburb" || p.osm_value === "neighbourhood" ? p.city ?? p.district : null;
  const detail = [parent, p.state, p.country].filter((v, i, all) => v && v !== p.name && all.indexOf(v) === i).join(", ");
  return {
    id: `osm:${p.osm_type ?? "X"}${p.osm_id ?? `${lat.toFixed(4)},${lng.toFixed(4)}`}`,
    kind: "place",
    name: p.name,
    detail,
    lat,
    lng,
    ...countryCode(p.countrycode),
  };
}

async function photon(path: string): Promise<z.infer<typeof Collection>> {
  const res = await fetch(`${PHOTON}${path}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Photon ${res.status}`);
  return Collection.parse(await res.json());
}

export async function searchPlaces(query: string, near?: { lat: number; lng: number }): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: "10", lang: "en" });
  params.append("osm_tag", "place");
  if (near) {
    params.set("lat", near.lat.toFixed(2));
    params.set("lon", near.lng.toFixed(2));
  }
  const data = await photon(`/api/?${params}`);
  const seen = new Set<string>();
  return data.features
    .filter((f) => PLACE_TYPES.has(f.properties.osm_value ?? ""))
    .map(toPlace)
    .filter((p): p is Place => {
      if (!p) return false;
      const key = `${p.name}|${p.detail}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}

export async function reversePlace(lat: number, lng: number): Promise<Place | null> {
  const params = new URLSearchParams({ lat: lat.toFixed(4), lon: lng.toFixed(4), lang: "en", limit: "1" });
  const data = await photon(`/reverse?${params}`);
  const f = data.features[0];
  if (!f) return null;
  const p = f.properties;
  const name = p.city ?? p.district ?? p.county ?? p.name;
  if (!name) return null;
  return {
    id: `here:${lat.toFixed(4)},${lng.toFixed(4)}`,
    kind: "place",
    name,
    detail: ["Your current location", p.state, p.country].filter(Boolean).join(", "),
    lat,
    lng,
    ...countryCode(p.countrycode),
  };
}
