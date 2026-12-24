
import { useSyncExternalStore } from "react";
import { type Journey, JourneySchema, upgradeJourney } from "./journey";

const KEY = "rihlat:journeys:v1";
const listeners = new Set<() => void>();

type Stored = { journeys: Journey[]; unreadable: unknown[] };
let cache: Stored | null = null;

// Reads what is saved. Journeys from older versions are upgraded first. Anything still unreadable (a newer version
// of the site, or a damaged entry) is kept aside and written back untouched, never deleted.
export function readStored(text: string | null): Stored {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text ?? "[]");
  } catch {
    return { journeys: [], unreadable: text ? [text] : [] };
  }
  const journeys: Journey[] = [];
  const unreadable: unknown[] = [];
  for (const item of Array.isArray(parsed) ? parsed : []) {
    const result = JourneySchema.safeParse(upgradeJourney(item));
    if (result.success) journeys.push(result.data);
    else unreadable.push(item);
  }
  return { journeys, unreadable };
}

export const writeStored = ({ journeys, unreadable }: Stored) => JSON.stringify([...journeys, ...unreadable]);

function load(): Stored {
  if (cache) return cache;
  try {
    cache = readStored(localStorage.getItem(KEY));
    if (cache.unreadable.length) console.warn(`${cache.unreadable.length} saved journey(s) could not be read and were kept as they are.`);
  } catch {
    cache = { journeys: [], unreadable: [] };
  }
  return cache;
}

function commit(journeys: Journey[]) {
  cache = { journeys, unreadable: load().unreadable };
  try {
    localStorage.setItem(KEY, writeStored(cache));
  } catch {
    // Storage full or blocked: keep working in memory for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const SERVER: Journey[] | null = null;
const journeysOf = () => load().journeys;

// Returns null until the browser copy has been read, so pages can tell "loading" from "missing".
export function useJourneys(): Journey[] | null {
  return useSyncExternalStore(subscribe, journeysOf, () => SERVER);
}

export function useJourney(id: string): Journey | null | undefined {
  const all = useJourneys();
  if (all === null) return undefined;
  return all.find((j) => j.id === id) ?? null;
}

export function saveJourney(journey: Journey) {
  const others = load().journeys.filter((j) => j.id !== journey.id);
  commit([{ ...journey, updatedAt: new Date().toISOString() }, ...others]);
}

export function updateJourney(id: string, change: (j: Journey) => Journey) {
  const current = load().journeys.find((j) => j.id === id);
  if (current) saveJourney(change(current));
}

export function deleteJourney(id: string) {
  commit(load().journeys.filter((j) => j.id !== id));
}
