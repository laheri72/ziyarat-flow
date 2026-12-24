
import { useRouter } from "@/planner/components/nav";
import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { createJourney, mazaarPlace } from "@/planner/lib/journey";
import { saveJourney } from "@/planner/lib/journey-store";
import { getMazaar } from "@/planner/lib/mazaars";
import { useTitle } from "@/planner/lib/use-title";
import { getTrail } from "@/planner/lib/trails";

export default function NewJourney() {
  useTitle("Plan a journey");
  const router = useRouter();
  const [params] = useSearchParams();
  const add = params.get("add") ?? undefined;
  const startMazaar = params.get("start") ?? undefined;
  const trail = params.get("trail") ?? undefined;
  const created = useRef(false);

  useEffect(() => {
    if (created.current) return;
    created.current = true;
    const start = startMazaar && getMazaar(startMazaar) ? mazaarPlace(startMazaar) : null;
    const chosen = getTrail(trail ?? "");
    const mazaarIds = chosen ? [...chosen.mazaarIds] : add && getMazaar(add) && add !== startMazaar ? [add] : [];
    const journey = createJourney({ start, mazaarIds, name: chosen?.title ?? null, step: start ? "mazaars" : "start" });
    saveJourney(journey);
    router.replace(`/plan/${journey.id}/${journey.step}`);
  }, [add, startMazaar, trail, router]);

  return (
    <main id="main" className="grid min-h-dvh place-items-center text-ink-2" aria-busy="true">
      <p>Starting a new journey…</p>
    </main>
  );
}
