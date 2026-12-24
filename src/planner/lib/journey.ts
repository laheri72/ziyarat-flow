import { z } from "zod";
import { getMazaar, placeLine } from "./mazaars";
import { TRAVEL_MODES } from "./travel";

export const PlaceSchema = z.object({
  id: z.string(),
  kind: z.enum(["mazaar", "place"]),
  name: z.string(),
  detail: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  countryCode: z.string().regex(/^[A-Z]{2}$/).optional(),
});
export type Place = z.infer<typeof PlaceSchema>;

export const STEPS = [
  { id: "start", label: "Starting point", question: "Where are you starting from?" },
  { id: "mazaars", label: "Mazaars", question: "Which mazaars do you wish to visit?" },
  { id: "nearby", label: "Near your route", question: "These are near your route. Include any?" },
  { id: "travel", label: "Travel", question: "How are you travelling?" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];
export type Stage = StepId | "plan";
export const STEP_IDS = STEPS.map((s) => s.id) as StepId[];
const STAGE_ORDER: Stage[] = [...STEP_IDS, "plan"];
export const RADIUS_OPTIONS = [10, 25, 50, 100] as const;

// Saved journeys carry the version of the format they were written in. When the format changes, bump this and add
// a step to MIGRATIONS that turns a journey of the previous version into the new one, so saved plans keep working.
export const JOURNEY_VERSION = 1;
const MIGRATIONS: Record<number, (journey: Record<string, unknown>) => Record<string, unknown>> = {
  // 1: (j) => ({ ...j, version: 2, newField: defaultValue }),
};

// Brings a stored journey up to the current version. Anything unrecognised is returned unchanged for the schema to judge.
export function upgradeJourney(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null || typeof (raw as { version?: unknown }).version !== "number") return raw;
  let journey = raw as Record<string, unknown>;
  while ((journey.version as number) < JOURNEY_VERSION) {
    const step = MIGRATIONS[journey.version as number];
    if (!step) return journey;
    journey = step(journey);
  }
  return journey;
}

export const JourneySchema = z.object({
  id: z.string(),
  version: z.literal(JOURNEY_VERSION),
  createdAt: z.string(),
  updatedAt: z.string(),
  name: z.string().max(80).nullable().default(null),
  step: z.enum(["start", "mazaars", "nearby", "travel", "plan"]),
  start: PlaceSchema.nullable(),
  mazaarIds: z.array(z.string()),
  nearbyIds: z.array(z.string()),
  radiusKm: z.number().positive(),
  roundTrip: z.boolean(),
  mode: z.enum([...TRAVEL_MODES, "mixed"]).nullable(),
  legModes: z.record(z.string(), z.enum(TRAVEL_MODES)),
  legTrains: z.record(z.string(), z.string()).default({}),
  legAirports: z
    .record(z.string(), z.object({ from: z.string().optional(), to: z.string().optional(), via: z.string().optional() }))
    .default({}),
  customOrder: z.array(z.string()).nullable(),
  // Day-by-day timing. A default rather than a new version: journeys saved before it simply get these values.
  schedule: z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      leave: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      visitMin: z.number().int().min(15).max(24 * 60),
    })
    .default({ date: null, leave: "08:00", visitMin: 60 }),
});
export type Journey = z.infer<typeof JourneySchema>;

export function createJourney(init: Partial<Journey> = {}): Journey {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID().slice(0, 8),
    version: JOURNEY_VERSION,
    createdAt: now,
    updatedAt: now,
    name: null,
    step: "start",
    start: null,
    mazaarIds: [],
    nearbyIds: [],
    radiusKm: 25,
    roundTrip: true,
    mode: null,
    legModes: {},
    legTrains: {},
    legAirports: {},
    customOrder: null,
    schedule: { date: null, leave: "08:00", visitMin: 60 },
    ...init,
  };
}

export function mazaarPlace(id: string): Place | null {
  const m = getMazaar(id);
  if (!m) return null;
  return { id: `m:${m.id}`, kind: "mazaar", name: m.name, detail: placeLine(m), lat: m.lat, lng: m.lng, countryCode: m.countryCode };
}

export const mazaarIdOf = (place: Place) => (place.kind === "mazaar" ? place.id.slice(2) : null);

// Every mazaar the journey will visit, chosen ones first; skips the start if it is a mazaar.
export function visitPlaces(j: Journey): Place[] {
  const startMazaar = j.start ? mazaarIdOf(j.start) : null;
  const ids = [...new Set([...j.mazaarIds, ...j.nearbyIds])].filter((id) => id !== startMazaar);
  return ids.map(mazaarPlace).filter((p): p is Place => p !== null);
}

// The furthest step the traveller may open, given what has been answered so far.
export function furthestStage(j: Journey): Stage {
  if (!j.start) return "start";
  if (visitPlaces(j).length === 0) return "mazaars";
  if (!j.mode) return "travel";
  return "plan";
}

export const canOpen = (j: Journey, stage: Stage) =>
  STAGE_ORDER.indexOf(stage) <= STAGE_ORDER.indexOf(furthestStage(j));

export const nextStage = (stage: Stage): Stage =>
  STAGE_ORDER[Math.min(STAGE_ORDER.length - 1, STAGE_ORDER.indexOf(stage) + 1)];

export const prevStage = (stage: Stage): Stage | null =>
  STAGE_ORDER.indexOf(stage) > 0 ? STAGE_ORDER[STAGE_ORDER.indexOf(stage) - 1] : null;

export const isStage = (value: string): value is Stage => (STAGE_ORDER as string[]).includes(value);

export function journeyTitle(j: Journey): string {
  if (j.name) return j.name;
  const places = visitPlaces(j);
  if (!j.start && places.length === 0) return "New journey";
  const from = j.start?.name.split(",")[0] ?? "Somewhere";
  if (places.length === 0) return `From ${from}`;
  const first = getMazaar(j.mazaarIds[0] ?? "")?.city ?? places[0].name;
  const more = places.length - 1;
  return more > 0 ? `${from} to ${first} and ${more} more` : `${from} to ${first}`;
}
