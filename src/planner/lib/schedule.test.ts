import { describe, expect, it } from "vitest";
import type { Place } from "./journey";
import type { Stage } from "./plan";
import { type Item, buildSchedule, clockAt, dateOf } from "./schedule";
import type { Part } from "./stage";

const place = (name: string, kind: Place["kind"] = "mazaar"): Place => ({ id: name, kind, name, detail: "", lat: 0, lng: 0 });
const HOME = place("Mumbai", "place");
const pt = (name: string) => ({ name, lat: 0, lng: 0 });

const drive = (from: string, to: string, min: number): Part => ({ kind: "drive", from: pt(from), to: pt(to), distanceKm: min, durationMin: min, geometry: [], basis: "road" });
const train = (from: string, to: string, departure: number, min: number, days = 127): Part => ({
  kind: "train",
  from: pt(from),
  to: pt(to),
  distanceKm: 1,
  durationMin: min,
  geometry: [],
  basis: "timetable",
  train: { number: "12009", name: "Shatabdi", days, departure, arrival: (departure + min) % 1440, arrivalDayOffset: 0 },
});
const flight = (from: string, to: string, min: number): Part => ({ kind: "flight", from: pt(from), to: pt(to), distanceKm: 1, durationMin: min, geometry: [], basis: "estimate", flight: { from, to } });

function stage(from: Place, to: Place, parts: Part[], waitMin = 0): Stage {
  return {
    key: `${from.id}>${to.id}`,
    index: 0,
    from,
    to,
    requested: "car",
    straightKm: 1,
    status: "ready",
    mode: "car",
    distanceKm: 1,
    durationMin: 1,
    geometry: [],
    plan: { parts, waitMin } as unknown as Stage["plan"],
  };
}

const at = (t: number) => `${Math.floor(t / 1440) + 1} ${clockAt(t)}`;
const describeItem = (i: Item) => {
  switch (i.kind) {
    case "leave":
    case "overnight":
      return `${i.kind} ${i.place} ${at(i.at)}`;
    case "arrive":
      return `arrive ${i.place} ${at(i.at)}`;
    case "visit":
      return `visit ${i.place.name} ${at(i.at)}-${clockAt(i.until)}`;
    default:
      return `${i.kind} ${i.label} ${at(i.at)}-${clockAt(i.until)}`;
  }
};
const timeline = (s: ReturnType<typeof buildSchedule>) => s.days.flatMap((d) => d.items.map(describeItem));

const opts = { date: null, leave: "08:00", visitMin: 60 };

describe("buildSchedule", () => {
  it("leaves, drives, visits and comes home on one day", () => {
    const A = place("Qutbi");
    const s = buildSchedule([stage(HOME, A, [drive("Mumbai", "Qutbi", 300)]), stage(A, HOME, [drive("Qutbi", "Mumbai", 300)])], true, opts);
    expect(timeline(s)).toEqual([
      "leave Mumbai 1 08:00",
      "travel Drive to Qutbi 1 08:00-13:00",
      "arrive Qutbi 1 13:00",
      "visit Qutbi 1 13:00-14:00",
      "travel Drive to Mumbai 1 14:00-19:00",
      "arrive Mumbai 1 19:00",
    ]);
    expect(s.days).toHaveLength(1);
    expect(s.complete).toBe(true);
  });

  it("stays overnight rather than driving late, and sets off in the morning", () => {
    const A = place("Qutbi");
    const B = place("Fakhri");
    const s = buildSchedule([stage(HOME, A, [drive("Mumbai", "Qutbi", 600)]), stage(A, B, [drive("Qutbi", "Fakhri", 240)])], false, { ...opts, visitMin: 120 });
    // 08:00 + 10 h = 18:00, visit until 20:00; a 4 h drive would end at midnight, so overnight first.
    expect(timeline(s)).toContain("overnight Qutbi 1 20:00");
    expect(timeline(s)).toContain("travel Drive to Fakhri 2 07:00-11:00");
    expect(s.days.map((d) => d.index)).toEqual([0, 1]);
  });

  it("visits next morning when arriving after dark", () => {
    const A = place("Qutbi");
    const s = buildSchedule([stage(HOME, A, [drive("Mumbai", "Qutbi", 14 * 60)])], false, opts);
    expect(timeline(s).slice(-2)).toEqual(["overnight Qutbi 1 22:00", "visit Qutbi 2 07:00-08:00"]);
  });

  it("waits for the next train, on a day it runs", () => {
    const A = place("Qutbi");
    // Leaves 08:00 on Thursday 2026-12-03; the train runs only on Saturdays (bit 5) at 06:00.
    const s = buildSchedule([stage(HOME, A, [train("Mumbai Central", "Ahmedabad", 6 * 60, 420, 1 << 5)])], false, { ...opts, date: "2026-12-03" });
    const ride = s.days.flatMap((d) => d.items).find((i) => i.kind === "travel")!;
    expect(dateOf("2026-12-03", Math.floor(ride.at / 1440))).toBe("2026-12-05");
    expect(clockAt(ride.at)).toBe("06:00");
    expect(s.days[0].date).toBe("2026-12-03");
  });

  it("takes the same day's train when there is time to reach it", () => {
    const A = place("Qutbi");
    const s = buildSchedule([stage(HOME, A, [train("Mumbai Central", "Ahmedabad", 9 * 60, 420)])], false, opts);
    expect(timeline(s)).toContain("wait Wait for the train at Mumbai Central 1 08:00-09:00");
    expect(timeline(s)).toContain("travel 12009 Shatabdi to Ahmedabad 1 09:00-16:00");
  });

  it("puts airport time before the first flight and the connection between flights", () => {
    const A = place("Hutaib");
    const s = buildSchedule(
      [stage(HOME, A, [drive("Mumbai", "BOM", 30), flight("BOM", "MCT", 180), flight("MCT", "SAH", 180), drive("SAH", "Hutaib", 60)], 180 + 180)],
      false,
      opts,
    );
    expect(timeline(s)).toEqual([
      "leave Mumbai 1 08:00",
      "travel Drive to BOM 1 08:00-08:30",
      "wait At BOM 1 08:30-11:30",
      "travel Fly BOM to MCT 1 11:30-14:30",
      "wait Change planes at MCT 1 14:30-17:30",
      "travel Fly MCT to SAH 1 17:30-20:30",
      "travel Drive to Hutaib 1 20:30-21:30",
      "arrive Hutaib 1 21:30",
      "overnight Hutaib 1 21:30",
      "visit Hutaib 2 07:00-08:00",
    ]);
  });

  it("does not hold back a long drive that starts in the morning", () => {
    const A = place("Qutbi");
    const s = buildSchedule([stage(HOME, A, [drive("Mumbai", "Qutbi", 13 * 60)])], false, opts);
    expect(timeline(s)[1]).toBe("travel Drive to Qutbi 1 08:00-21:00");
  });

  it("stops at the first stage that is not planned yet", () => {
    const A = place("Qutbi");
    const pending = { ...stage(A, HOME, []), status: "pending" as const, plan: null };
    const s = buildSchedule([stage(HOME, A, [drive("Mumbai", "Qutbi", 60)]), pending], true, opts);
    expect(s.complete).toBe(false);
    expect(timeline(s).at(-1)).toBe("visit Qutbi 1 09:00-10:00");
  });
});
