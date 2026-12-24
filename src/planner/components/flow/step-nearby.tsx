
import { useMemo } from "react";
import { type Journey, RADIUS_OPTIONS } from "@/planner/lib/journey";
import { updateJourney } from "@/planner/lib/journey-store";
import { getMazaar, placeLine } from "@/planner/lib/mazaars";
import { formatDistance, formatDuration } from "@/planner/lib/travel";
import { type NearbyMazaar, useNearby, usePlan } from "@/planner/lib/use-plan";
import { CheckIcon, PlusIcon } from "../icons";
import { JourneyMap, type MapCandidate, type MapStop, routeOf } from "../journey-map-lazy";
import { Notice, Octagon, buttonStyles } from "../ui";
import { ContinueButton, FlowShell } from "./flow-shell";

export function detourText(n: Pick<NearbyMazaar, "detour">) {
  if (!n.detour) return "Working out the detour…";
  const { km, min, estimate } = n.detour;
  if (km < 0.5) return "Right on your way";
  return `${estimate ? "About " : ""}+${formatDistance(km)}, +${formatDuration(min)}`;
}

export function StepNearby({ journey }: { journey: Journey }) {
  const plan = usePlan(journey, { chosenOnly: true });
  const { nearby, loading, detoursPending } = useNearby(journey, plan);
  const included = new Set(journey.nearbyIds);
  const visible = nearby;
  const outside = loading ? [] : journey.nearbyIds.filter((id) => !nearby.some((n) => n.mazaar.id === id)).map(getMazaar);
  const includedCount = journey.nearbyIds.length;
  const routeProblem = plan.totals.unavailable > 0;

  const toggle = (id: string) =>
    updateJourney(journey.id, (j) => ({
      ...j,
      nearbyIds: j.nearbyIds.includes(id) ? j.nearbyIds.filter((x) => x !== id) : [...j.nearbyIds, id],
    }));
  const includeAll = () =>
    updateJourney(journey.id, (j) => ({ ...j, nearbyIds: [...new Set([...j.nearbyIds, ...visible.map((n) => n.mazaar.id)])] }));
  const clearAll = () => updateJourney(journey.id, (j) => ({ ...j, nearbyIds: [] }));
  const setRadius = (radiusKm: number) => updateJourney(journey.id, (j) => ({ ...j, radiusKm }));

  const stops: MapStop[] = useMemo(() => {
    if (!plan.start) return [];
    return [
      { ...plan.start, label: "", tone: "start" as const },
      ...plan.ordered.map((p, i) => ({ ...p, label: String(i + 1), tone: "stop" as const })),
    ];
  }, [plan.start, plan.ordered]);
  const route = useMemo(() => routeOf(plan.stages), [plan.stages]);

  const candidates: MapCandidate[] = useMemo(
    () =>
      visible.map((n) => ({
        id: n.mazaar.id,
        name: n.mazaar.name,
        detail: placeLine(n.mazaar),
        lat: n.mazaar.lat,
        lng: n.mazaar.lng,
        included: journey.nearbyIds.includes(n.mazaar.id),
        detour: n.detour,
      })),
    [visible, journey.nearbyIds],
  );

  const groups = useMemo(() => {
    const out: { key: string; from: string; to: string; items: NearbyMazaar[] }[] = [];
    for (const n of visible) {
      const key = `${n.between[0].id}>${n.between[1].id}`;
      const last = out[out.length - 1];
      if (last?.key === key) last.items.push(n);
      else out.push({ key, from: n.between[0].name, to: n.between[1].name, items: [n] });
    }
    return out;
  }, [visible]);

  return (
    <FlowShell
      journey={journey}
      step="nearby"
      wide
      hint="Mazaars close to the roads you will drive, with the extra travel each one adds."
      footer={
        <ContinueButton href={`/plan/${journey.id}/travel`}>
          {includedCount > 0 ? `Continue with ${includedCount} added` : "Continue"}
        </ContinueButton>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <div className="order-2 lg:order-1">
          <fieldset>
            <legend className="text-base font-semibold">Look within this distance of your route</legend>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {RADIUS_OPTIONS.map((r) => (
                <label
                  key={r}
                  className="relative flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-line-strong bg-surface font-semibold tabular has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-marble has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-zari-deep"
                >
                  <input
                    type="radio"
                    name="radius"
                    value={r}
                    checked={journey.radiusKm === r}
                    onChange={() => setRadius(r)}
                    className="sr-only"
                  />
                  {r} km
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-8" aria-live="polite" aria-busy={loading || detoursPending}>
            {routeProblem && (
              <Notice tone="alert">
                Part of this journey could not be planned, so we could not look for mazaars along it.
              </Notice>
            )}
            {loading ? (
              <div className="space-y-3" aria-label="Looking along your route">
                <p className="text-ink-2">Looking along your route…</p>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-20 animate-pulse rounded-panel bg-line/50" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <div className="rounded-panel border border-dashed border-line-strong p-6">
                <p className="text-lg font-semibold">No other mazaars within {journey.radiusKm} km of this route.</p>
                {journey.radiusKm < 100 ? (
                  <button
                    type="button"
                    onClick={() => setRadius(RADIUS_OPTIONS.find((r) => r > journey.radiusKm) ?? 100)}
                    className={buttonStyles("secondary", "md", "mt-4")}
                  >
                    Look further, within {RADIUS_OPTIONS.find((r) => r > journey.radiusKm)} km
                  </button>
                ) : (
                  <p className="mt-2 text-ink-2">You can continue; your chosen mazaars are all on the plan.</p>
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-lg">
                    <span className="font-semibold">{visible.length}</span> {visible.length === 1 ? "mazaar" : "mazaars"} near
                    your route
                    {includedCount > 0 && <span className="text-ink-2">, {includedCount} included</span>}
                  </p>
                  {visible.some((n) => !included.has(n.mazaar.id)) ? (
                    <button type="button" onClick={includeAll} className={buttonStyles("secondary", "md")}>
                      Include all
                    </button>
                  ) : (
                    <button type="button" onClick={clearAll} className={buttonStyles("quiet", "md")}>
                      Remove all
                    </button>
                  )}
                </div>

                <div className="mt-5 space-y-7">
                  {groups.map((g) => (
                    <section key={g.key} aria-label={`Between ${g.from} and ${g.to}`}>
                      <h2 className="font-sans text-sm font-semibold text-ink-3">
                        Between {g.from} and {g.to}
                      </h2>
                      <ul className="mt-2 space-y-2">
                        {g.items.map((n) => {
                          const on = included.has(n.mazaar.id);
                          return (
                            <li
                              key={n.mazaar.id}
                              className={`flex items-center gap-4 rounded-panel border px-4 py-3 transition-colors sm:px-5 ${
                                on ? "border-zari bg-zari-wash/60" : "border-line bg-surface"
                              }`}
                            >
                              <Octagon tone={on ? "included" : "nearby"} size={30} />
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold leading-snug">{n.mazaar.name}</p>
                                <p className="text-sm text-ink-2">{n.mazaar.city}</p>
                                <p className="mt-1 text-sm">
                                  <span className={n.detour?.estimate ? "text-estimate" : "font-semibold text-zari-deep"}>
                                    {detourText(n)}
                                  </span>
                                  {n.detour?.estimate && <span className="text-estimate"> (estimate)</span>}
                                </p>
                              </div>
                              <button
                                type="button"
                                aria-pressed={on}
                                aria-label={`${on ? "Included" : "Include"} ${n.mazaar.name}`}
                                onClick={() => toggle(n.mazaar.id)}
                                className={buttonStyles(on ? "primary" : "secondary", "md", "shrink-0 px-4")}
                              >
                                {on ? <CheckIcon size={20} /> : <PlusIcon size={20} />}
                                <span className="hidden sm:inline">{on ? "Included" : "Include"}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              </>
            )}

            {outside.length > 0 && (
              <section aria-labelledby="outside-heading" className="mt-8">
                <h2 id="outside-heading" className="font-sans text-sm font-semibold text-ink-3">
                  Included earlier, further than {journey.radiusKm} km from the route
                </h2>
                <ul className="mt-2 space-y-2">
                  {outside.map(
                    (m) =>
                      m && (
                        <li key={m.id} className="flex items-center gap-4 rounded-panel border border-zari bg-zari-wash/60 px-4 py-3 sm:px-5">
                          <Octagon tone="included" size={30} />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold leading-snug">{m.name}</p>
                            <p className="text-sm text-ink-2">{m.city}</p>
                          </div>
                          <button type="button" onClick={() => toggle(m.id)} className={buttonStyles("secondary", "md", "shrink-0")}>
                            Remove
                          </button>
                        </li>
                      ),
                  )}
                </ul>
              </section>
            )}
          </div>
        </div>

        <div className="order-1 lg:sticky lg:top-6 lg:order-2">
          <div className="h-[42vh] min-h-72 overflow-hidden rounded-panel border border-line lg:h-[max(20rem,calc(100dvh-28rem))]">
            <JourneyMap
              label="Map of your route and the mazaars near it"
              stops={stops}
              lines={route.lines}
              waypoints={route.waypoints}
              candidates={candidates}
              onToggleCandidate={toggle}
              className="h-full w-full"
            />
          </div>
        </div>
      </div>
    </FlowShell>
  );
}
