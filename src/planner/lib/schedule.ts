import type { Place } from "./journey";
import type { Stage } from "./plan";
import { clock } from "./stage";
import { ESTIMATE } from "./travel";

// Turns a planned journey into a day-by-day timetable: when to leave, travel, arrive and visit, and where to stay
// overnight. Times are minutes from midnight of the first day.

export type ScheduleOptions = {
  date: string | null; // YYYY-MM-DD; without it trains are assumed to run every day
  leave: string; // "HH:MM" on the first day
  visitMin: number; // time spent at each mazaar
};

// No setting off by road in the evening: a drive that would run well past DAY_END and would start in the afternoon
// waits for DAY_START next day. A drive that starts in the morning goes ahead, however long it is, since waiting
// would only lose a day; long drives already carry their own warning.
export const DAY_START = 7 * 60;
export const DAY_END = 21 * 60;
const AFTERNOON = 13 * 60;
const LATE_ALLOWANCE_MIN = 60;
const STATION_BUFFER_MIN = 20;

export type Item =
  | { kind: "leave"; at: number; place: string }
  | { kind: "travel"; at: number; until: number; mode: "drive" | "train" | "flight"; label: string; estimate: boolean }
  | { kind: "wait"; at: number; until: number; label: string }
  | { kind: "arrive"; at: number; place: string; final: boolean }
  | { kind: "visit"; at: number; until: number; place: Place }
  | { kind: "overnight"; at: number; place: string };

export type Day = { index: number; date: string | null; items: Item[] };
export type Schedule = { days: Day[]; complete: boolean; trainsByDate: boolean };

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const dayOf = (t: number) => Math.floor(t / 1440);
const timeOfDay = (t: number) => ((t % 1440) + 1440) % 1440;
const nextMorning = (t: number) => (dayOf(t) + 1) * 1440 + DAY_START;

// Calendar date of day n of the journey, worked in UTC so time zones never shift it.
export function dateOf(start: string, n: number): string {
  const [y, m, d] = start.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
// Bit index used by the train data: 0 = Monday ... 6 = Sunday.
const weekdayBit = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

export function buildSchedule(stages: Stage[], roundTrip: boolean, options: ScheduleOptions): Schedule {
  const items: Item[] = [];
  let t = minutes(options.leave);
  let complete = true;

  const overnightAt = (place: string) => {
    items.push({ kind: "overnight", at: t, place });
    t = nextMorning(t);
  };

  if (stages.length) items.push({ kind: "leave", at: t, place: stages[0].from.name });

  for (const [i, stage] of stages.entries()) {
    const plan = stage.plan;
    if (stage.status !== "ready" || !plan) {
      complete = false;
      break;
    }
    const flights = plan.parts.filter((p) => p.kind === "flight").length;
    const connections = Math.max(0, flights - 1);
    let flightsSeen = 0;

    for (const part of plan.parts) {
      if (part.kind === "drive") {
        const now = timeOfDay(t);
        const runsLate = now + part.durationMin > DAY_END + LATE_ALLOWANCE_MIN;
        const fitsInADay = part.durationMin <= DAY_END - DAY_START;
        if (now >= DAY_END || (runsLate && now >= AFTERNOON && fitsInADay)) overnightAt(part.from.name);
        items.push({ kind: "travel", at: t, until: t + part.durationMin, mode: "drive", label: `Drive to ${part.to.name}`, estimate: part.basis !== "road" });
        t += part.durationMin;
      } else if (part.kind === "train" && part.train) {
        const train = part.train;
        const earliest = t + STATION_BUFFER_MIN;
        let departs = dayOf(earliest) * 1440 + train.departure;
        for (let k = 0; k < 8; k++) {
          const candidate = (dayOf(earliest) + k) * 1440 + train.departure;
          const runs = !options.date || (train.days & (1 << weekdayBit(dateOf(options.date, dayOf(candidate))))) !== 0;
          if (candidate >= earliest && runs) {
            departs = candidate;
            break;
          }
        }
        if (departs - t > STATION_BUFFER_MIN) items.push({ kind: "wait", at: t, until: departs, label: `Wait for the train at ${part.from.name}` });
        const arrives = departs + part.durationMin;
        items.push({ kind: "travel", at: departs, until: arrives, mode: "train", label: `${train.number} ${train.name} to ${part.to.name}`, estimate: false });
        t = arrives;
      } else if (part.kind === "flight") {
        // Airport time before the first flight; a connection between flights. Both are estimates, like the flights.
        const before = flightsSeen === 0 ? Math.max(0, plan.waitMin - connections * ESTIMATE.connectionMin) : ESTIMATE.connectionMin;
        items.push({ kind: "wait", at: t, until: t + before, label: flightsSeen === 0 ? `At ${part.from.name}` : `Change planes at ${part.from.name}` });
        t += before;
        items.push({ kind: "travel", at: t, until: t + part.durationMin, mode: "flight", label: `Fly ${part.flight?.from ?? ""} to ${part.flight?.to ?? ""}`.trim(), estimate: true });
        t += part.durationMin;
        flightsSeen++;
      }
    }

    const final = i === stages.length - 1;
    items.push({ kind: "arrive", at: t, place: stage.to.name, final });
    const visiting = !final || !roundTrip;
    if (visiting && stage.to.kind === "mazaar") {
      if (timeOfDay(t) >= DAY_END || timeOfDay(t) < DAY_START) overnightAt(stage.to.name);
      items.push({ kind: "visit", at: t, until: t + options.visitMin, place: stage.to });
      t += options.visitMin;
    }
  }

  const days: Day[] = [];
  for (const item of items) {
    const index = Math.max(0, dayOf(item.at));
    let day = days[days.length - 1];
    if (!day || day.index !== index) {
      day = { index, date: options.date ? dateOf(options.date, index) : null, items: [] };
      days.push(day);
    }
    day.items.push(item);
  }
  return { days, complete, trainsByDate: !!options.date };
}

// The time of day of a moment in the schedule, as "08:00".
export const clockAt = (t: number) => clock(timeOfDay(t));
