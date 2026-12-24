
import { Link } from "@/planner/components/nav";
import { useRouter } from "@/planner/components/nav";
import { type Place, createJourney, journeyTitle, visitPlaces } from "@/planner/lib/journey";
import { saveJourney, useJourneys } from "@/planner/lib/journey-store";
import { PlaceSearch } from "../place-search";

export function HeroStart() {
  const router = useRouter();
  const journeys = useJourneys();
  const latest = journeys?.find((j) => j.start && visitPlaces(j).length > 0);

  function begin(start: Place) {
    const journey = createJourney({ start, step: "mazaars" });
    saveJourney(journey);
    router.push(`/plan/${journey.id}/mazaars`);
  }

  return (
    <div className="rounded-panel border border-line bg-surface p-5 shadow-lift sm:p-7">
      <PlaceSearch
        label="Where are you starting from?"
        placeholder="A town, city or mazaar"
        includePlaces
        onSelect={begin}
      />
      <p className="mt-4 text-ink-2">Choose a place to begin. Your plan is saved on this device as you go.</p>
      {latest && (
        <p className="mt-4 border-t border-line pt-4">
          <span className="text-ink-2">Continue planning </span>
          <Link
            href={`/plan/${latest.id}/${latest.step}`}
            className="font-semibold underline decoration-zari underline-offset-4 hover:decoration-2"
          >
            {journeyTitle(latest)}
          </Link>
        </p>
      )}
    </div>
  );
}
