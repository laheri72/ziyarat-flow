
import { Link } from "@/planner/components/nav";
import { useRouter } from "@/planner/components/nav";
import { useEffect } from "react";
import { type Stage, canOpen, furthestStage } from "@/planner/lib/journey";
import { updateJourney, useJourney } from "@/planner/lib/journey-store";
import { SiteHeader } from "../site-header";
import { buttonStyles } from "../ui";
import { JourneyPlan } from "../plan/journey-plan";
import { StepMazaars } from "./step-mazaars";
import { StepNearby } from "./step-nearby";
import { StepStart } from "./step-start";
import { StepTravel } from "./step-travel";

export function JourneyFlow({ id, stage }: { id: string; stage: Stage }) {
  const journey = useJourney(id);
  const router = useRouter();
  const allowed = journey ? canOpen(journey, stage) : false;

  useEffect(() => {
    if (!journey) return;
    if (!allowed) router.replace(`/plan/${id}/${furthestStage(journey)}`);
    else if (journey.step !== stage) updateJourney(id, (j) => ({ ...j, step: stage }));
  }, [journey, allowed, stage, id, router]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);

  if (journey === undefined || (journey && !allowed)) {
    return <div className="min-h-dvh" aria-busy="true" />;
  }

  if (journey === null) {
    return (
      <>
        <SiteHeader />
        <main id="main" className="site-container py-20">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-medium">This journey is not on this device</h1>
            <p className="mt-4 text-lg text-ink-2">
              Journeys are saved in the browser where they were planned. Open it there, or start a new one here.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/plan/new" className={buttonStyles("primary", "lg")}>
                Plan a new journey
              </Link>
              <Link href="/journeys" className={buttonStyles("secondary", "lg")}>
                My journeys
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  switch (stage) {
    case "start":
      return <StepStart journey={journey} />;
    case "mazaars":
      return <StepMazaars journey={journey} />;
    case "nearby":
      return <StepNearby journey={journey} />;
    case "travel":
      return <StepTravel journey={journey} />;
    case "plan":
      return <JourneyPlan journey={journey} />;
  }
}
