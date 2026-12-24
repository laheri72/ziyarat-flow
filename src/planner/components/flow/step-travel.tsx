
import type { Journey } from "@/planner/lib/journey";
import { updateJourney } from "@/planner/lib/journey-store";
import type { JourneyMode } from "@/planner/lib/travel";
import { MODE_ICON } from "../icons";
import { ContinueButton, FlowShell } from "./flow-shell";

const OPTIONS: { id: JourneyMode; label: string; detail: string; estimate?: boolean }[] = [
  {
    id: "mixed",
    label: "Fastest for each stage",
    detail: "Road, train, or a flight for long distances, whichever gets you there soonest. You can change any stage.",
  },
  { id: "car", label: "By car", detail: "Your own car or a taxi. Routed along real roads." },
  { id: "bus", label: "By bus", detail: "Routed along real roads, with slower bus timings." },
  { id: "train", label: "By train", detail: "Real trains from the Indian Railways timetable, with the drive to and from the station." },
  { id: "flight", label: "By flight", detail: "Between real airports. Flight times are estimates.", estimate: true },
];

export function StepTravel({ journey }: { journey: Journey }) {
  const choose = (mode: JourneyMode) => updateJourney(journey.id, (j) => ({ ...j, mode, legModes: {} }));

  return (
    <FlowShell
      journey={journey}
      step="travel"
      hint="Travel between countries is always planned by air. Within a country, pick what suits you best."
      footer={
        <ContinueButton href={`/plan/${journey.id}/plan`} disabled={!journey.mode}>
          Show my plan
        </ContinueButton>
      }
    >
      <fieldset>
        <legend className="sr-only">How are you travelling?</legend>
        <div className="grid gap-3">
          {OPTIONS.map((o) => {
            const Icon = MODE_ICON[o.id];
            return (
              <label
                key={o.id}
                className="group relative flex cursor-pointer items-center gap-4 rounded-panel border-2 border-line bg-surface px-5 py-4 transition-colors hover:border-line-strong has-[:checked]:border-ink has-[:checked]:bg-white has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-zari-deep"
              >
                <input
                  type="radio"
                  name="mode"
                  value={o.id}
                  checked={journey.mode === o.id}
                  onChange={() => choose(o.id)}
                  className="sr-only"
                />
                <span className="grid size-14 shrink-0 place-items-center rounded-control bg-marble text-ink group-has-[:checked]:bg-ink group-has-[:checked]:text-marble">
                  <Icon size={28} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold">{o.label}</span>
                  <span className={`block ${o.estimate ? "text-estimate" : "text-ink-2"}`}>{o.detail}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-line-strong group-has-[:checked]:border-ink"
                >
                  <span className="size-3.5 scale-0 rounded-full bg-ink transition-transform group-has-[:checked]:scale-100" />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {!journey.mode && <p className="mt-8 text-ink-3">Choose how you are travelling to see your plan.</p>}
    </FlowShell>
  );
}
