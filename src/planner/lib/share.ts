import { PLANNER_BASE } from "./paths";
import { type Journey, JourneySchema, createJourney, furthestStage, upgradeJourney } from "./journey";

// A shared journey travels in the URL fragment (after #), which browsers never send to a server, so nobody's
// starting point ends up in server logs. It holds the traveller's answers, not their id or timestamps.
const MAX_LENGTH = 12_000;

type Shared = Omit<Journey, "id" | "createdAt" | "updatedAt" | "step">;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): string {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

// Everything but the fields that belong to one device's copy.
const LOCAL_FIELDS = ["id", "createdAt", "updatedAt", "step"] as const;

export function encodeJourney(journey: Journey): string {
  const answers: Partial<Journey> = { ...journey };
  for (const field of LOCAL_FIELDS) delete answers[field];
  return toBase64Url(JSON.stringify(answers as Shared));
}

export const shareUrl = (origin: string, journey: Journey) => `${origin}${PLANNER_BASE}/plan/import#${encodeJourney(journey)}`;

// A fresh copy of a shared journey for this device, or null if the link is damaged or not a journey.
export function decodeJourney(fragment: string): Journey | null {
  const data = fragment.replace(/^#/, "");
  if (!data || data.length > MAX_LENGTH || !/^[\w-]+$/.test(data)) return null;
  let answers: unknown;
  try {
    answers = JSON.parse(fromBase64Url(data));
  } catch {
    return null;
  }
  if (typeof answers !== "object" || answers === null || Array.isArray(answers)) return null;
  const fresh = createJourney();
  const result = JourneySchema.safeParse(
    upgradeJourney({ ...answers, id: fresh.id, createdAt: fresh.createdAt, updatedAt: fresh.updatedAt, step: "start" }),
  );
  if (!result.success) return null;
  return { ...result.data, step: furthestStage(result.data) };
}
