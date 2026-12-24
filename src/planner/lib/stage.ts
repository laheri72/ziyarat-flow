import { z } from "zod";
import railMeta from "@/planner/data/rail/meta.json";
import { TRAVEL_MODES } from "./travel";

// One planned stage between two stops, as built by the server: the parts travelled and the choices available.
export const STAGE_MODES = ["auto", ...TRAVEL_MODES] as const;
export type StageMode = (typeof STAGE_MODES)[number];

const Point = z.object({ name: z.string(), lat: z.number(), lng: z.number() });

export const PartSchema = z.object({
  kind: z.enum(["drive", "train", "flight"]),
  from: Point,
  to: Point,
  distanceKm: z.number(),
  durationMin: z.number(),
  geometry: z.array(z.tuple([z.number(), z.number()])),
  basis: z.enum(["road", "timetable", "estimate"]),
  via: z.string().optional(),
  train: z
    .object({
      number: z.string(),
      name: z.string(),
      days: z.number(),
      departure: z.number(),
      arrival: z.number(),
      arrivalDayOffset: z.number(),
    })
    .optional(),
  flight: z.object({ from: z.string(), to: z.string() }).optional(),
});
export type Part = z.infer<typeof PartSchema>;

export const TrainChoiceSchema = z.object({
  number: z.string(),
  name: z.string(),
  days: z.number(),
  departure: z.number(),
  arrival: z.number(),
  arrivalDayOffset: z.number(),
  durationMin: z.number(),
  from: z.object({ code: z.string(), name: z.string() }),
  to: z.object({ code: z.string(), name: z.string() }),
});
export type TrainChoice = z.infer<typeof TrainChoiceSchema>;

export const AirportChoiceSchema = z.object({ iata: z.string(), name: z.string(), city: z.string(), km: z.number() });
export type AirportChoice = z.infer<typeof AirportChoiceSchema>;

export const PlannedStageSchema = z.object({
  mode: z.enum(TRAVEL_MODES),
  available: z.object({ car: z.boolean(), bus: z.boolean(), train: z.boolean(), flight: z.boolean() }),
  crossBorder: z.boolean(),
  noRoute: z.boolean(),
  parts: z.array(PartSchema),
  waitMin: z.number(),
  distanceKm: z.number(),
  durationMin: z.number(),
  notes: z.array(z.string()),
  trains: z.array(TrainChoiceSchema),
  // via: connecting cities, when no direct flights run between the two countries.
  airports: z
    .object({ from: z.array(AirportChoiceSchema), to: z.array(AirportChoiceSchema), via: z.array(AirportChoiceSchema).default([]) })
    .nullable(),
});
export type PlannedStage = z.infer<typeof PlannedStageSchema>;

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function runningDays(mask: number): string {
  const on = DAY_NAMES.filter((_, i) => mask & (1 << i));
  if (on.length === 7) return "Daily";
  if (on.length === 6) return `Daily except ${DAY_NAMES.find((_, i) => !(mask & (1 << i)))}`;
  return on.join(", ");
}

export const clock = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.round(min % 60)).padStart(2, "0")}`;

// The month of the Indian Railways timetable the trains come from, e.g. "August 2026".
export const TIMETABLE_MONTH = new Date(`${railMeta.feedVersion.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
