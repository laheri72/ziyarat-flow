
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@/planner/components/nav";
import { Fragment, useMemo, useState } from "react";
import { type Journey, type Place, journeyTitle, mazaarIdOf } from "@/planner/lib/journey";
import { updateJourney } from "@/planner/lib/journey-store";
import type { Stage } from "@/planner/lib/plan";
import { type Part, type PlannedStage, TIMETABLE_MONTH, clock, runningDays } from "@/planner/lib/stage";
import { ESTIMATE, MODE_LABEL, TRAVEL_MODES, type TravelMode, formatDistance, formatDuration } from "@/planner/lib/travel";
import { type Plan, stageQueryKey, usePlan } from "@/planner/lib/use-plan";
import { CarIcon, DownIcon, ExternalIcon, InfoIcon, MODE_ICON, PencilIcon, PlaneIcon, TrainIcon, UpIcon } from "../icons";
import { JourneyMap, type MapStop, routeOf } from "../journey-map-lazy";
import { Brand } from "../site-header";
import { DayByDay } from "./day-by-day";
import { PlanActions } from "./plan-actions";
import { Octagon, buttonStyles } from "../ui";

const MODE_SUMMARY: Record<NonNullable<Journey["mode"]>, string> = {
  car: "By car",
  bus: "By bus",
  train: "By train",
  flight: "By flight",
  mixed: "Fastest for each stage",
};

export function JourneyPlan({ journey }: { journey: Journey }) {
  const plan = usePlan(journey);
  const title = journeyTitle(journey);

  const stops: MapStop[] = useMemo(() => {
    if (!plan.start) return [];
    return [
      { ...plan.start, label: "", tone: "start" as const },
      ...plan.ordered.map((p, i) => ({ ...p, label: String(i + 1), tone: "stop" as const })),
    ];
  }, [plan.start, plan.ordered]);
  const route = useMemo(() => routeOf(plan.stages), [plan.stages]);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip lg:h-dvh print:block print:h-auto">
      <header className="border-b border-line/70 bg-marble">
        <div className="site-gutter flex h-[4.5rem] items-center justify-between gap-3">
          <Brand compact />
          <nav aria-label="Journey" className="flex items-center gap-1 print:hidden">
            <Link href="/journeys" className={buttonStyles("quiet", "md", "px-3 text-ink-2")}>
              My journeys
            </Link>
            <Link href="/plan/new" className={buttonStyles("secondary", "md", "hidden sm:inline-flex")}>
              New journey
            </Link>
          </nav>
        </div>
      </header>

      <main id="main" className="flex flex-1 flex-col lg:min-h-0 lg:flex-row print:block">
        {/* Maps draw on a canvas that does not print reliably, so a printed plan is the itinerary alone. */}
        <div className="h-[52vh] min-h-80 border-b border-line lg:order-2 lg:h-auto lg:flex-1 lg:border-b-0 lg:border-l print:hidden">
          <JourneyMap label={`Map of ${title}`} stops={stops} lines={route.lines} waypoints={route.waypoints} className="h-full w-full" />
        </div>

        {/* relative: screen-reader-only labels are absolutely positioned and would otherwise stretch the page. */}
        <div className="relative lg:order-1 lg:w-[34rem] lg:shrink-0 lg:overflow-y-auto xl:w-[38rem] print:w-full print:overflow-visible">
          <div className="site-gutter pb-12 pt-8 print:px-0 print:pt-4">
            <TitleBlock journey={journey} title={title} />
            <Figures plan={plan} />
            <PlanActions journey={journey} plan={plan} title={title} />
            <Itinerary journey={journey} plan={plan} />
            <DayByDay journey={journey} plan={plan} />
            <Answers journey={journey} />
            <Method />
            <p className="mt-8 hidden border-t border-line pt-3 text-sm text-ink-2 print:block">
              Printed {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} from Rihlat al-Zair.
              Distances and times are a guide for planning; check current timetables, flights, visas and advisories before you travel.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function TitleBlock({ journey, title }: { journey: Journey; title: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);

  if (editing) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const name = draft.trim().slice(0, 80);
          updateJourney(journey.id, (j) => ({ ...j, name: name || null }));
          setEditing(false);
        }}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <label className="flex-1">
          <span className="mb-1 block text-sm font-semibold text-ink-2">Journey name</span>
          <input
            autoFocus
            value={draft}
            maxLength={80}
            onChange={(e) => setDraft(e.target.value)}
            className="h-14 w-full rounded-control border-2 border-line-strong bg-surface px-4 text-lg outline-none focus:border-ink"
          />
        </label>
        <div className="flex gap-2">
          <button type="submit" className={buttonStyles("primary", "md")}>
            Save name
          </button>
          <button type="button" onClick={() => setEditing(false)} className={buttonStyles("quiet", "md")}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div>
      <p className="text-sm font-semibold text-zari-deep">Your ziyarat plan</p>
      <div className="mt-1 flex items-start gap-2">
        <h1 className="flex-1 text-2xl font-medium sm:text-[2.5rem] sm:leading-[1.1]">{title}</h1>
        <button
          type="button"
          onClick={() => {
            setDraft(title);
            setEditing(true);
          }}
          className="grid size-12 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-ink/6 hover:text-ink print:hidden"
          aria-label="Rename this journey"
        >
          <PencilIcon />
        </button>
      </div>
    </div>
  );
}

function Figures({ plan }: { plan: Plan }) {
  const { totals, ordered } = plan;
  const busy = plan.ordering || totals.pending;
  const about = totals.hasEstimates && <span className="block font-sans text-sm text-estimate">about</span>;
  const value = "mt-1 font-serif text-lg font-medium leading-tight tabular sm:text-xl";
  return (
    <dl
      className="mt-6 grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.8fr)] divide-x divide-line rounded-panel border border-line bg-surface"
      aria-busy={busy}
    >
      <div className="px-3 py-4 sm:px-4">
        <dt className="text-sm text-ink-2">Distance</dt>
        <dd className={value}>
          {busy ? (
            <Skeleton />
          ) : (
            <>
              {about}
              <span>{formatDistance(totals.distanceKm)}</span>
            </>
          )}
        </dd>
      </div>
      <div className="px-3 py-4 sm:px-4">
        <dt className="text-sm text-ink-2">Time travelling</dt>
        <dd className={value}>
          {busy ? (
            <Skeleton />
          ) : (
            <>
              {about}
              <span>{formatDuration(totals.durationMin)}</span>
            </>
          )}
        </dd>
      </div>
      <div className="px-3 py-4 sm:px-4">
        <dt className="text-sm text-ink-2">Mazaars</dt>
        <dd className={value}>
          {totals.hasEstimates && !busy && <span className="block font-sans text-sm">&nbsp;</span>}
          {ordered.length || "–"}
        </dd>
      </div>
      {totals.unavailable > 0 && !busy && (
        <p className="col-span-3 border-t border-line px-4 py-3 text-sm text-alert">
          Totals leave out {totals.unavailable === 1 ? "1 stage" : `${totals.unavailable} stages`} we could not plan.
        </p>
      )}
    </dl>
  );
}

const Skeleton = () => <span className="inline-block h-7 w-20 animate-pulse rounded-md bg-line/70 align-middle" />;

function Itinerary({ journey, plan }: { journey: Journey; plan: Plan }) {
  const { start, ordered, stages } = plan;
  if (!start) return null;
  if (plan.ordering) {
    return (
      <section className="mt-10" aria-busy="true">
        <p className="text-ink-2">Working out the best order…</p>
        <div className="mt-3 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-panel bg-line/50" />
          ))}
        </div>
      </section>
    );
  }

  const move = (index: number, delta: -1 | 1) => {
    const ids = ordered.map((p) => p.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    updateJourney(journey.id, (j) => ({ ...j, customOrder: ids }));
  };

  const sequence: { place: Place; role: "start" | "visit" | "end"; visitIndex: number }[] = [
    { place: start, role: "start", visitIndex: -1 },
    ...ordered.map((place, i) => ({ place, role: "visit" as const, visitIndex: i })),
    ...(journey.roundTrip && ordered.length ? [{ place: start, role: "end" as const, visitIndex: -1 }] : []),
  ];

  return (
    <section aria-labelledby="itinerary-heading" className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="itinerary-heading" className="text-xl font-medium">
          Stage by stage
        </h2>
        {journey.customOrder ? (
          <button
            type="button"
            onClick={() => updateJourney(journey.id, (j) => ({ ...j, customOrder: null }))}
            className="min-h-11 text-base font-semibold text-zari-deep underline decoration-zari underline-offset-4"
          >
            Use the suggested order
          </button>
        ) : (
          <p className="text-sm text-ink-2">Ordered for the least travel</p>
        )}
      </div>

      <ol className="mt-5">
        {sequence.map((item, i) => {
          const stage = stages[i];
          return (
            <li key={`${item.place.id}-${i}`} className="break-inside-avoid">
              <StopRow
                place={item.place}
                role={item.role}
                number={item.visitIndex + 1}
                onUp={item.role === "visit" && item.visitIndex > 0 ? () => move(item.visitIndex, -1) : undefined}
                onDown={item.role === "visit" && item.visitIndex < ordered.length - 1 ? () => move(item.visitIndex, 1) : undefined}
              />
              {stage && <StageRow journey={journey} stage={stage} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StopRow({
  place,
  role,
  number,
  onUp,
  onDown,
}: {
  place: Place;
  role: "start" | "visit" | "end";
  number: number;
  onUp?: () => void;
  onDown?: () => void;
}) {
  const mazaarId = mazaarIdOf(place);
  const lead = role === "start" ? "Start" : role === "end" ? "Back to" : null;
  return (
    <div className="flex items-center gap-4">
      <div className="grid w-10 shrink-0 place-items-center">
        {role === "visit" ? <Octagon tone="stop" size={36} label={number} /> : <Octagon tone="start" size={36} />}
      </div>
      <div className="min-w-0 flex-1 py-1">
        {lead && <p className="text-sm text-ink-3">{lead}</p>}
        <p className="font-semibold leading-snug">
          {mazaarId ? (
            <Link href={`/mazaars/${mazaarId}`} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              {place.name}
            </Link>
          ) : (
            place.name
          )}
        </p>
        {place.detail && <p className="truncate text-sm text-ink-2">{place.detail}</p>}
      </div>
      {role === "visit" && (
        <div className="flex shrink-0 gap-1 print:hidden">
          <button
            type="button"
            onClick={onUp}
            disabled={!onUp}
            aria-label={`Visit ${place.name} earlier`}
            className="grid size-11 place-items-center rounded-control text-ink-2 hover:bg-ink/6 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <UpIcon />
          </button>
          <button
            type="button"
            onClick={onDown}
            disabled={!onDown}
            aria-label={`Visit ${place.name} later`}
            className="grid size-11 place-items-center rounded-control text-ink-2 hover:bg-ink/6 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <DownIcon />
          </button>
        </div>
      )}
    </div>
  );
}

function directionsUrl(stage: Stage) {
  const parts = stage.plan?.parts ?? [];
  if (parts.length !== 1 || parts[0].kind !== "drive") return null;
  const params = new URLSearchParams({
    api: "1",
    origin: `${stage.from.lat},${stage.from.lng}`,
    destination: `${stage.to.lat},${stage.to.lng}`,
    travelmode: stage.mode === "bus" ? "transit" : "driving",
  });
  return `https://www.google.com/maps/dir/?${params}`;
}

const PART_ICON = { drive: CarIcon, train: TrainIcon, flight: PlaneIcon };

const linkStyle =
  "inline-flex min-h-11 items-center gap-2 font-semibold text-ink underline decoration-zari underline-offset-4 hover:decoration-2";

function StageRow({ journey, stage }: { journey: Journey; stage: Stage }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<"train" | "airports" | null>(null);
  const plan = stage.plan;
  const Icon = MODE_ICON[stage.mode];
  const estimate = plan?.parts.some((p) => p.basis === "estimate") ?? false;
  const ready = stage.status === "ready" && plan !== null;
  const setMode = (mode: TravelMode) =>
    updateJourney(journey.id, (j) => ({ ...j, legModes: { ...j.legModes, [stage.key]: mode } }));
  const modes = plan ? TRAVEL_MODES.filter((m) => plan.available[m] || m === stage.mode) : TRAVEL_MODES;
  const directions = directionsUrl(stage);
  const via = plan?.parts.length === 1 ? plan.parts[0].via : undefined;
  const canChangeTrain = ready && stage.mode === "train" && plan.trains.length > 1;
  const canChangeAirports =
    ready &&
    stage.mode === "flight" &&
    !!plan.airports &&
    (plan.airports.from.length > 1 || plan.airports.to.length > 1 || plan.airports.via.length > 1);
  const toggle = (panel: "train" | "airports") => setOpen((current) => (current === panel ? null : panel));
  const thread = estimate
    ? "border-l-[3px] border-dashed border-estimate/70"
    : ready
      ? "border-l-[3px] border-zari"
      : "border-l-[3px] border-dotted border-line-strong";

  return (
    <div className="flex gap-4">
      <div className="flex w-10 shrink-0 justify-center">
        <span className={`my-1 ${thread}`} aria-hidden="true" />
      </div>
      <div className="my-3 min-w-0 flex-1 rounded-panel border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Icon size={22} className={estimate ? "text-estimate" : "text-zari-deep"} />
          {modes.length > 1 ? (
            <>
              <label className="sr-only" htmlFor={`mode-${stage.key}`}>
                Travel mode from {stage.from.name} to {stage.to.name}
              </label>
              <span className="hidden font-semibold print:inline">{MODE_LABEL[stage.mode]}</span>
              <select
                id={`mode-${stage.key}`}
                value={stage.mode}
                onChange={(e) => setMode(e.target.value as TravelMode)}
                className="min-h-11 rounded-[0.625rem] border border-line-strong bg-marble pl-3 pr-8 font-semibold print:hidden"
              >
                {modes.map((m) => (
                  <option key={m} value={m}>
                    {MODE_LABEL[m]}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <span className="font-semibold">{MODE_LABEL[stage.mode]}</span>
          )}
          {ready && stage.distanceKm !== null && stage.durationMin !== null && (
            <p className={`ml-auto text-right tabular ${estimate ? "text-estimate" : ""}`}>
              <span className="font-semibold">
                {estimate && "About "}
                {formatDuration(stage.durationMin)}
              </span>
              <span className="text-ink-2">, {formatDistance(stage.distanceKm)}</span>
            </p>
          )}
        </div>

        {ready && via && <p className="mt-2 text-ink-2">via {via}</p>}
        {ready && plan.parts.length > 1 && (
          <ol className="mt-3 space-y-2">
            {plan.parts.map((p, i) => {
              const next = plan.parts[i + 1];
              return (
                <Fragment key={i}>
                  <PartRow part={p} />
                  {p.kind === "flight" && next?.kind === "flight" && (
                    <li className="flex gap-3 text-estimate">
                      <span className="w-5 shrink-0" aria-hidden="true" />
                      <p className="min-w-0 flex-1 text-sm leading-snug">
                        Change planes at {p.to.name}, allow about {formatDuration(ESTIMATE.connectionMin)}
                      </p>
                    </li>
                  )}
                </Fragment>
              );
            })}
          </ol>
        )}
        {plan?.notes.map((n) => (
          <p key={n} className="mt-2 text-sm text-ink-2">
            {n}
          </p>
        ))}

        {stage.status === "pending" && <p className="mt-3 text-ink-2">Planning this stage…</p>}
        {stage.status === "no-road" && plan && (
          <div className="mt-3 flex flex-wrap gap-2">
            {plan.available.flight && (
              <button type="button" onClick={() => setMode("flight")} className={buttonStyles("secondary", "md")}>
                Fly this stage
              </button>
            )}
            {plan.available.train && (
              <button type="button" onClick={() => setMode("train")} className={buttonStyles("secondary", "md")}>
                Go by train
              </button>
            )}
          </div>
        )}
        {stage.status === "error" && (
          <div className="mt-3 text-alert">
            <p>The planning service did not respond.</p>
            <button
              type="button"
              onClick={() => queryClient.invalidateQueries({ queryKey: stageQueryKey(stage.from, stage.to) })}
              className={buttonStyles("secondary", "md", "mt-3")}
            >
              Try again
            </button>
          </div>
        )}

        {(canChangeTrain || canChangeAirports || (directions && ready)) && (
          <div className="mt-2 flex flex-wrap gap-x-5 print:hidden">
            {canChangeTrain && (
              <button type="button" aria-expanded={open === "train"} onClick={() => toggle("train")} className={linkStyle}>
                Change train
              </button>
            )}
            {canChangeAirports && (
              <button type="button" aria-expanded={open === "airports"} onClick={() => toggle("airports")} className={linkStyle}>
                Change airports
              </button>
            )}
            {directions && ready && (
              <a href={directions} target="_blank" rel="noopener noreferrer" className={linkStyle}>
                Directions <span className="sr-only">for this stage, opens Google Maps</span>
                <ExternalIcon size={18} />
              </a>
            )}
          </div>
        )}
        {open === "train" && canChangeTrain && <TrainChoices journey={journey} stage={stage} plan={plan} />}
        {open === "airports" && canChangeAirports && <AirportChoices journey={journey} stage={stage} plan={plan} />}
      </div>
    </div>
  );
}

// One line per part: the drive to the station or airport, the train or flight, and the drive on.
function PartRow({ part }: { part: Part }) {
  const Icon = PART_ICON[part.kind];
  const t = part.train;
  return (
    <li className="flex gap-3">
      <Icon size={20} className={`mt-0.5 shrink-0 ${part.basis === "estimate" ? "text-estimate" : "text-ink-3"}`} />
      <p className="min-w-0 flex-1 leading-snug">
        {t ? (
          <>
            <span className="font-semibold">
              <span className="tabular">{t.number}</span> {t.name}
            </span>
            <span className="block text-sm tabular text-ink-2">
              {part.from.name} {clock(t.departure)} to {part.to.name} {clock(t.arrival)}
              {t.arrivalDayOffset > 0 && ` (next day)`}, {runningDays(t.days).toLowerCase()}
            </span>
          </>
        ) : part.kind === "flight" && part.flight ? (
          <span className="text-estimate">
            Fly {part.flight.from} to {part.flight.to}, about {formatDuration(part.durationMin)}
          </span>
        ) : (
          <span className="text-ink-2">
            Drive {formatDistance(part.distanceKm)} to {part.to.name}
          </span>
        )}
      </p>
    </li>
  );
}

function TrainChoices({ journey, stage, plan }: { journey: Journey; stage: Stage; plan: PlannedStage }) {
  const current = plan.parts.find((p) => p.kind === "train")?.train?.number;
  const choose = (number: string) =>
    updateJourney(journey.id, (j) => ({ ...j, legTrains: { ...j.legTrains, [stage.key]: number } }));
  return (
    <fieldset className="mt-2 rounded-control border border-line">
      <legend className="sr-only">
        Direct trains from near {stage.from.name} to near {stage.to.name}
      </legend>
      <ul className="divide-y divide-line">
        {plan.trains.map((t) => (
          <li key={t.number}>
            <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-marble has-[:checked]:bg-zari-wash/60">
              <input
                type="radio"
                name={`train-${stage.key}`}
                checked={t.number === current}
                onChange={() => choose(t.number)}
                className="mt-1 size-5 shrink-0 accent-[var(--color-ink)]"
              />
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block font-semibold">
                  <span className="tabular">{t.number}</span> {t.name}
                </span>
                <span className="block text-sm tabular text-ink-2">
                  {clock(t.departure)} to {clock(t.arrival)}, {formatDuration(t.durationMin)}, {runningDays(t.days).toLowerCase()}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function AirportChoices({ journey, stage, plan }: { journey: Journey; stage: Stage; plan: PlannedStage }) {
  const airports = plan.airports;
  // One flight, or two with a connection: the first leaves from the departure airport, the last lands at the arrival.
  const flights = plan.parts.flatMap((p) => (p.kind === "flight" && p.flight ? [p.flight] : []));
  if (!airports || flights.length === 0) return null;
  const choose = (end: "from" | "to" | "via", iata: string) =>
    updateJourney(journey.id, (j) => ({
      ...j,
      legAirports: { ...j.legAirports, [stage.key]: { ...j.legAirports[stage.key], [end]: iata } },
    }));
  const pickers = [
    { end: "from" as const, label: "Fly from", options: airports.from, value: flights[0].from, detail: (km: number) => `${km} km away` },
    ...(airports.via.length > 0 && flights.length > 1
      ? [{ end: "via" as const, label: "Connect in", options: airports.via, value: flights[0].to, detail: (km: number) => `${km.toLocaleString("en-IN")} km flown` }]
      : []),
    { end: "to" as const, label: "Fly to", options: airports.to, value: flights[flights.length - 1].to, detail: (km: number) => `${km} km away` },
  ];
  return (
    <div className={`mt-2 grid gap-3 ${pickers.length === 3 ? "" : "sm:grid-cols-2"}`}>
      {pickers.map((p) => (
        <label key={p.end} className="block">
          <span className="mb-1 block text-sm font-semibold text-ink-2">{p.label}</span>
          <select
            value={p.value}
            onChange={(e) => choose(p.end, e.target.value)}
            disabled={p.options.length < 2}
            className="min-h-11 w-full rounded-[0.625rem] border border-line-strong bg-marble pl-3 pr-8 font-semibold"
          >
            {p.options.map((a) => (
              <option key={a.iata} value={a.iata}>
                {a.city || a.name} ({a.iata}), {p.detail(a.km)}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

function Answers({ journey }: { journey: Journey }) {
  const rows = [
    { step: "start", label: "Starting from", value: journey.start?.name ?? "Not chosen" },
    {
      step: "mazaars",
      label: "Mazaars",
      value: `${journey.mazaarIds.length} chosen${journey.roundTrip ? ", returning home" : ", ending at the last"}`,
    },
    {
      step: "nearby",
      label: "Near your route",
      value: journey.nearbyIds.length ? `${journey.nearbyIds.length} added, within ${journey.radiusKm} km` : "None added",
    },
    { step: "travel", label: "Travelling", value: journey.mode ? MODE_SUMMARY[journey.mode] : "Not chosen" },
  ];
  return (
    <section aria-labelledby="answers-heading" className="mt-12 print:hidden">
      <h2 id="answers-heading" className="text-xl font-medium">
        Your answers
      </h2>
      <p className="mt-1 text-ink-2">Change any of them; the rest of your plan stays as it is.</p>
      <dl className="mt-4 divide-y divide-line rounded-panel border border-line bg-surface">
        {rows.map((r) => (
          <div key={r.step} className="flex items-center gap-4 px-4 py-3">
            <div className="min-w-0 flex-1">
              <dt className="text-sm text-ink-2">{r.label}</dt>
              <dd className="truncate font-semibold">{r.value}</dd>
            </div>
            <Link href={`/plan/${journey.id}/${r.step}`} className={buttonStyles("quiet", "md", "shrink-0 px-4")}>
              Change<span className="sr-only"> {r.label.toLowerCase()}</span>
            </Link>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Method() {
  return (
    <details className="group mt-10 rounded-panel border border-line bg-surface print:hidden">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 font-semibold [&::-webkit-details-marker]:hidden">
        <InfoIcon className="text-ink-2" />
        How we work out the numbers
      </summary>
      <div className="space-y-3 border-t border-line px-4 py-4 text-ink-2">
        <p>
          <strong className="text-ink">Between countries</strong> every stage is a flight, from an airport with international
          flights, reached by road or by train for longer trips. Where no regular direct flights run, as between India and
          Yemen, the plan connects through a hub city and allows {formatDuration(ESTIMATE.connectionMin)} to change planes.
          You can choose other airports and another connecting city. Within a country we choose the
          fastest way door to door: road or train, or a flight when going by land would take more than 8 hours.
        </p>
        <p>
          <strong className="text-ink">Car</strong> stages follow real roads, with typical driving times and no allowance for
          traffic or rest stops.
        </p>
        <p>
          <strong className="text-ink">Bus</strong> stages use the same roads, with times {Math.round((ESTIMATE.busTimeFactor - 1) * 100)}%
          longer than by car.
        </p>
        <p>
          <strong className="text-ink">Train</strong> stages use real direct trains from the Indian Railways timetable of{" "}
          {TIMETABLE_MONTH}, between stations near each place. They include the drive to and from the station and 20 minutes
          before departure. The line on the map joins the stations the train stops at.
        </p>
        <p>
          <strong className="text-ink">Flight</strong> stages are estimates between real airports: the direct distance at{" "}
          {ESTIMATE.flightSpeedKmh} km/h plus {ESTIMATE.flightOverheadMin} minutes for take-off and landing, the drive to and
          from the airport, and 2 hours at the airport (3 for international flights).
        </p>
        <p>
          The order of mazaars is chosen to keep total travel as short as possible, visiting each country&apos;s mazaars together.
          Mazaar locations come from Sigatul Mazaraat and public sources; some are marked to the town rather than the exact
          building.
        </p>
      </div>
    </details>
  );
}
