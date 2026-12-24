import { SiteFooter } from "@/planner/components/site-footer";
import { SiteHeader } from "@/planner/components/site-header";
import { useTitle } from "@/planner/lib/use-title";
import { JourneyList } from "./journey-list";

export default function JourneysPage() {
  useTitle("My journeys");
  return (
    <>
      <SiteHeader />
      <main id="main" className="site-container min-h-[70vh] pb-24 pt-12">
        <div className="max-w-3xl">
          <h1 className="text-3xl font-medium">My journeys</h1>
          <p className="mt-3 text-lg text-ink-2">
            Journeys are saved on this device as you plan them. Open one to pick up where you left off.
          </p>
          <JourneyList />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
