import { z } from "zod";
import raw from "@/planner/data/duat.json";

export const DaiSchema = z.object({
  number: z.number().int().min(1).max(52),
  name: z.string().min(3),
  years: z.string(),
  restingPlace: z.string(),
  mazaarId: z.string().nullable(),
  note: z.string().nullable(),
});

export type Dai = z.infer<typeof DaiSchema>;

export const DUAT: readonly Dai[] = z.array(DaiSchema).parse(raw);

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

// "31st, 32nd and 48th"
export function ordinalList(numbers: number[]): string {
  const words = numbers.map(ordinal);
  return words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

export const restingCount = (n: number) => (n === 1 ? "1 Dai resting here" : `${n} Du'aat resting here`);

export const duatAt = (mazaarId: string) => DUAT.filter((d) => d.mazaarId === mazaarId);
