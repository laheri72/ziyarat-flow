
import { Link } from "@/planner/components/nav";
import { useId, useMemo } from "react";
import { type Journey, mazaarIdOf } from "@/planner/lib/journey";
import { updateJourney } from "@/planner/lib/journey-store";
import { DAY_END, DAY_START, type Item, buildSchedule, clockAt } from "@/planner/lib/schedule";
import { clock } from "@/planner/lib/stage";
import { formatDuration } from "@/planner/lib/travel";
import type { Plan } from "@/planner/lib/use-plan";
import { CarIcon, PlaneIcon, TrainIcon } from "../icons";
import { Octagon } from "../ui";

const LEAVE_TIMES = Array.from({ length: 15 }, (_, i) => clock(5 * 60 + i * 30)); // 05:00 to 12:00
const VISIT_TIMES = [30, 45, 60, 90, 120, 180, 240];
const TRAVEL_ICON = { drive: CarIcon, train: TrainIcon, flight: PlaneIcon };
const LONG_WAIT_MIN = 3 * 60;

const dayTitle = (index: number, date: string | null) =>
  date
    ? `Day ${index + 1} · ${new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}`
    : `Day ${index + 1}`;

function Row({ item }: { item: Item }) {
  const time = <span className="w-14 shrink-0 font-semibold tabular">{clockAt(item.at)}</span>;
  switch (item.kind) {
    case "leave":
      return <li className="flex gap-3">{time}<span>Leave {item.place}</span></li>;
    case "arrive":
      return <li className="flex gap-3">{time}<span>{item.final ? `Back at ${item.place}` : `Arrive at ${item.place}`}</span></li>;
    case "visit": {
      const id = mazaarIdOf(item.place);
      return (
        <li className="flex gap-3">
          {time}
          <span className="flex min-w-0 items-start gap-2">
            <Octagon tone="stop" size={20} />
            <span>
              Ziyarat at{" "}
              {id ? (
                <Link href={`/mazaars/${id}`} className="font-semibold underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                  {item.place.name}
                </Link>
              ) : (
                <span className="font-semibold">{item.place.name}</span>
              )}
              <span className="text-ink-2">, until {clockAt(item.until)}</span>
            </span>
          </span>
        </li>
      );
    }
    case "travel": {
      const Icon = TRAVEL_ICON[item.mode];
      return (
        <li className={`flex gap-3 ${item.estimate ? "text-estimate" : ""}`}>
          {time}
          <span className="flex min-w-0 items-start gap-2">
            <Icon size={20} className="mt-0.5 shrink-0" />
            <span>
              {item.label}
              <span className={item.estimate ? "" : "text-ink-2"}>
                , {item.estimate ? "about " : ""}
                {formatDuration(item.until - item.at)}
              </span>
            </span>
          </span>
        </li>
      );
    }
    case "wait": {
      // The planner picks the train that is quickest door to door, which may leave hours later than another one.
      const longTrainWait = item.label.startsWith("Wait for the train") && item.until - item.at > LONG_WAIT_MIN;
      return (
        <li className="flex gap-3 text-ink-2">
          {time}
          <span>
            {item.label}, {formatDuration(item.until - item.at)}
            {longTrainWait && (
              <span className="block text-sm text-estimate print:hidden">
                A long wait: under &ldquo;Stage by stage&rdquo; you can choose another train for this stage.
              </span>
            )}
          </span>
        </li>
      );
    }
    case "overnight":
      return (
        <li className="flex gap-3">
          <span className="w-14 shrink-0" />
          <span className="font-semibold text-zari-deep">
            Stay overnight {/station|airport/i.test(item.place) ? "near" : "in"} {item.place}
          </span>
        </li>
      );
  }
}

export function DayByDay({ journey, plan }: { journey: Journey; plan: Plan }) {
  const ids = useId();
  const { schedule: options, roundTrip } = journey;
  const schedule = useMemo(() => buildSchedule(plan.stages, roundTrip, options), [plan.stages, roundTrip, options]);
  const set = (change: Partial<Journey["schedule"]>) => updateJourney(journey.id, (j) => ({ ...j, schedule: { ...j.schedule, ...change } }));
  const hasTrains = plan.stages.some((s) => s.plan?.parts.some((p) => p.kind === "train"));

  if (plan.ordering || plan.stages.length === 0) return null;

  const field = "min-h-11 w-full rounded-[0.625rem] border border-line-strong bg-marble px-3 font-semibold";
  return (
    <section aria-labelledby="days-heading" className="mt-12">
      <h2 id="days-heading" className="text-xl font-medium">
        Day by day
      </h2>
      <p className="mt-1 text-ink-2 print:hidden">
        Choose when you set out to see each day of the journey. Road travel is planned between {clock(DAY_START)} and{" "}
        {clock(DAY_END)}.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3 print:hidden">
        <label htmlFor={`${ids}-date`} className="block">
          <span className="mb-1 block text-sm font-semibold text-ink-2">Starting on</span>
          <input
            id={`${ids}-date`}
            type="date"
            value={options.date ?? ""}
            onChange={(e) => set({ date: /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) ? e.target.value : null })}
            className={field}
          />
        </label>
        <label htmlFor={`${ids}-leave`} className="block">
          <span className="mb-1 block text-sm font-semibold text-ink-2">Leaving at</span>
          <select id={`${ids}-leave`} value={options.leave} onChange={(e) => set({ leave: e.target.value })} className={field}>
            {LEAVE_TIMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={`${ids}-visit`} className="block">
          <span className="mb-1 block text-sm font-semibold text-ink-2">Time at each mazaar</span>
          <select id={`${ids}-visit`} value={options.visitMin} onChange={(e) => set({ visitMin: Number(e.target.value) })} className={field}>
            {VISIT_TIMES.map((m) => (
              <option key={m} value={m}>
                {formatDuration(m)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {hasTrains && !options.date && (
        <p className="mt-3 text-sm text-estimate print:hidden">Choose a date to match trains to the days they run.</p>
      )}

      <ol className="mt-6 space-y-6">
        {schedule.days.map((day) => (
          <li key={day.index} className="break-inside-avoid rounded-panel border border-line bg-surface p-4">
            <h3 className="font-sans text-lg font-semibold">{dayTitle(day.index, day.date)}</h3>
            <ul className="mt-3 space-y-2">
              {day.items.map((item, i) => (
                <Row key={i} item={item} />
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {!schedule.complete && <p className="mt-3 text-ink-2">The rest of the days appear once every stage is planned.</p>}
      <p className="mt-3 text-sm text-ink-2">
        {schedule.days.length === 1 ? "1 day" : `${schedule.days.length} days`}. Times are a guide: they leave out traffic,
        meals and prayer times, and flights are estimates.
      </p>
    </section>
  );
}
