import { z } from "zod";
import raw from "@/planner/data/mazaars.json";
import { ordinal } from "./duat";
import { buildIndex, search } from "./search";

const ImageSchema = z.object({
  src: z.string().startsWith("/"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  credit: z.string(),
  license: z.string(),
  licenseUrl: z.url().optional(),
  sourceUrl: z.url(),
});

export const MazaarSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(2),
  aka: z.array(z.string()),
  buried: z.array(z.string()),
  city: z.string().min(1),
  region: z.string(),
  country: z.string().min(2),
  countryCode: z.string().length(2),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  precision: z.enum(["site", "locality"]),
  description: z.string(),
  duat: z.array(z.number().int().min(1).max(52)).default([]),
  others: z.array(z.string()).default([]),
  about: z.string().default(""),
  nearbyZiyarat: z.array(z.object({ name: z.string(), mapUrl: z.url() })).default([]),
  image: ImageSchema.optional(),
  gallery: z.array(ImageSchema).default([]),
});

export type Mazaar = z.infer<typeof MazaarSchema>;

export const MAZAARS: readonly Mazaar[] = z.array(MazaarSchema).parse(raw);

const byId = new Map(MAZAARS.map((m) => [m.id, m]));
export const getMazaar = (id: string) => byId.get(id);

const index = buildIndex(MAZAARS as Mazaar[], [
  { get: (m) => m.name, weight: 3 },
  { get: (m) => m.aka, weight: 2.5 },
  { get: (m) => m.city, weight: 2.2 },
  { get: (m) => m.buried, weight: 1.6 },
  { get: (m) => [m.region, m.country], weight: 1 },
  { get: (m) => m.duat.flatMap((n) => [String(n), ordinal(n)]), weight: 1.4 },
], (m) => (m.precision === "site" ? 0.1 : 0));

export const searchMazaars = (query: string, limit = 8) => search(index, query, limit);

export const placeLine = (m: Pick<Mazaar, "city" | "region" | "country">) =>
  [m.city, m.region && m.region !== m.city ? m.region : null, m.country].filter(Boolean).join(", ");
