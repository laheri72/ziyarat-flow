
import { useMemo } from "react";
import { haversineKm } from "@/planner/lib/geo";
import { type Journey, type Place, mazaarIdOf } from "@/planner/lib/journey";
import { updateJourney } from "@/planner/lib/journey-store";
import { MAZAARS, getMazaar, placeLine } from "@/planner/lib/mazaars";
import { formatDistance } from "@/planner/lib/travel";
import { CloseIcon, PlusIcon } from "../icons";
import { PlaceSearch } from "../place-search";
import { Octagon } from "../ui";
import { ContinueButton, FlowShell } from "./flow-shell";

export function StepMazaars({ journey }: { journey: Journey }) {
  const startMazaar = journey.start ? mazaarIdOf(journey.start) : null;
  const chosen = journey.mazaarIds.map(getMazaar).filter((m) => m !== undefined);
  const taken = useMemo(
    () => new Set([...journey.mazaarIds, ...(startMazaar ? [startMazaar] : [])]),
    [journey.mazaarIds, startMazaar],
  );

  const closeBy = useMemo(() => {
    const start = journey.start;
    if (!start) return [];
    return MAZAARS.filter((m) => !taken.has(m.id))
      .map((m) => ({ m, km: haversineKm(start, m) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 4);
  }, [journey.start, taken]);

  const update = (change: (ids: string[]) => string[]) =>
    updateJourney(journey.id, (j) => {
      const mazaarIds = change(j.mazaarIds);
      return { ...j, mazaarIds, nearbyIds: j.nearbyIds.filter((id) => !mazaarIds.includes(id)) };
    });
  const add = (place: Place) => {
    const id = mazaarIdOf(place);
    if (id) update((ids) => (ids.includes(id) ? ids : [...ids, id]));
  };
  const remove = (id: string) => update((ids) => ids.filter((x) => x !== id));
  const startName = journey.start?.name ?? "your starting point";

  return (
    <FlowShell
      journey={journey}
      step="mazaars"
      hint="Add as many as you like. The order does not matter; we work out the best one for you."
      footer={
        <ContinueButton href={`/plan/${journey.id}/nearby`} disabled={chosen.length === 0}>
          Continue
        </ContinueButton>
      }
    >
      <PlaceSearch
        label="Search mazaars"
        hint="By name, by town, or by the name of who rests there."
        placeholder="For example, Galiakot or Hakimi"
        taken={taken}
        onSelect={add}
        autoFocus={chosen.length === 0}
      />

      {chosen.length > 0 ? (
        <section aria-labelledby="chosen-heading" className="mt-10">
          <h2 id="chosen-heading" className="font-sans text-lg font-semibold">
            {chosen.length === 1 ? "1 mazaar chosen" : `${chosen.length} mazaars chosen`}
          </h2>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
            {chosen.map((m) => (
              <li key={m.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
                <Octagon tone="stop" size={30} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{m.name}</p>
                  <p className="truncate text-sm text-ink-2">{placeLine(m)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(m.id)}
                  aria-label={`Remove ${m.name}`}
                  className="grid size-12 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-alert-wash hover:text-alert"
                >
                  <CloseIcon />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-8 text-ink-3">Add at least one mazaar to continue.</p>
      )}

      {closeBy.length > 0 && (
        <section aria-labelledby="close-heading" className="mt-10">
          <h2 id="close-heading" className="font-sans text-lg font-semibold">
            Closest to {startName}
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {closeBy.map(({ m, km }) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => update((ids) => [...ids, m.id])}
                  className="flex h-full w-full items-center gap-3 rounded-control border border-dashed border-line-strong bg-transparent px-4 py-3 text-left hover:border-ink hover:bg-surface"
                >
                  <PlusIcon className="shrink-0 text-zari-deep" />
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug">{m.name}</span>
                    <span className="block text-sm text-ink-2">
                      {m.city}, {formatDistance(km)} away in a straight line
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10 rounded-panel border border-line bg-surface p-5">
        <label className="flex cursor-pointer items-start gap-4">
          <input
            type="checkbox"
            checked={journey.roundTrip}
            onChange={(e) => updateJourney(journey.id, (j) => ({ ...j, roundTrip: e.target.checked }))}
            className="mt-0.5 size-6 shrink-0 accent-[var(--color-ink)]"
          />
          <span>
            <span className="block font-semibold">Return to {startName} at the end</span>
            <span className="block text-ink-2">Untick this if the journey ends at the last mazaar.</span>
          </span>
        </label>
      </div>
    </FlowShell>
  );
}
