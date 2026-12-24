
import { Link } from "@/planner/components/nav";
import { useState } from "react";
import { MODE_ICON, TrashIcon } from "@/planner/components/icons";
import { Octagon, buttonStyles } from "@/planner/components/ui";
import { type Journey, journeyTitle, visitPlaces } from "@/planner/lib/journey";
import { deleteJourney, useJourneys } from "@/planner/lib/journey-store";

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function changedAgo(iso: string) {
  const minutes = Math.round((Date.parse(iso) - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  return rtf.format(Math.round(hours / 24), "day");
}

const STEP_LABEL: Record<Journey["step"], string> = {
  start: "Choosing a starting point",
  mazaars: "Choosing mazaars",
  nearby: "Looking near the route",
  travel: "Choosing how to travel",
  plan: "Plan ready",
};

export function JourneyList() {
  const journeys = useJourneys();
  const [confirming, setConfirming] = useState<string | null>(null);

  if (journeys === null) return <div className="mt-10 h-32 animate-pulse rounded-panel bg-line/50" aria-busy="true" />;

  if (journeys.length === 0) {
    return (
      <div className="mt-10 rounded-panel border border-dashed border-line-strong p-8">
        <p className="text-xl font-semibold">No journeys yet</p>
        <p className="mt-2 text-ink-2">Answer a few questions and your plan is saved here automatically.</p>
        <Link href="/plan/new" className={buttonStyles("primary", "lg", "mt-6")}>
          Plan a journey
        </Link>
      </div>
    );
  }

  return (
    <>
      <ul className="mt-10 space-y-3">
        {journeys.map((j) => {
          const stops = visitPlaces(j).length;
          const Icon = j.mode ? MODE_ICON[j.mode] : null;
          return (
            <li key={j.id} className="rounded-panel border border-line bg-surface p-5">
              <div className="flex items-start gap-4">
                <Octagon tone={j.step === "plan" ? "stop" : "nearby"} size={36} label={stops || undefined} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-sans text-lg font-semibold leading-snug">
                    <Link href={`/plan/${j.id}/${j.step}`} className="hover:underline hover:decoration-zari hover:underline-offset-4">
                      {journeyTitle(j)}
                    </Link>
                  </h2>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-2">
                    <span>{STEP_LABEL[j.step]}</span>
                    {Icon && <Icon size={20} aria-label={j.mode ?? undefined} />}
                    <span className="text-ink-3">Changed {changedAgo(j.updatedAt)}</span>
                  </p>
                </div>
              </div>

              {confirming === j.id ? (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-control bg-alert-wash px-4 py-3" role="alert">
                  <p className="flex-1 font-semibold text-alert">Delete this journey from this device?</p>
                  <button
                    type="button"
                    onClick={() => {
                      deleteJourney(j.id);
                      setConfirming(null);
                    }}
                    className={buttonStyles("primary", "md", "bg-alert hover:bg-[#82301c]")}
                  >
                    Delete
                  </button>
                  <button type="button" onClick={() => setConfirming(null)} className={buttonStyles("secondary", "md")} autoFocus>
                    Keep it
                  </button>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2 sm:pl-[3.25rem]">
                  <Link href={`/plan/${j.id}/${j.step}`} className={buttonStyles("primary", "md")}>
                    {j.step === "plan" ? "Open plan" : "Continue planning"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConfirming(j.id)}
                    className={buttonStyles("quiet", "md", "text-ink-2")}
                  >
                    <TrashIcon size={20} />
                    Delete
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Link href="/plan/new" className={buttonStyles("secondary", "lg", "mt-8")}>
        Plan another journey
      </Link>
    </>
  );
}
