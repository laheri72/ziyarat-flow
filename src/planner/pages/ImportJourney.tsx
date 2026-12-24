
import { Link } from "@/planner/components/nav";
import { useRouter } from "@/planner/components/nav";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { SiteHeader } from "@/planner/components/site-header";
import { buttonStyles } from "@/planner/components/ui";
import { saveJourney } from "@/planner/lib/journey-store";
import { useTitle } from "@/planner/lib/use-title";
import { decodeJourney } from "@/planner/lib/share";

// Saves a copy of a shared journey on this device, then opens it. The journey is read from the URL fragment,
// which never reaches the server.
const noSubscription = () => () => {};

export default function ImportJourney() {
  useTitle("Open a shared journey");
  const router = useRouter();
  const done = useRef(false);
  // The fragment exists only in the browser; on the server there is nothing to read yet.
  const hash = useSyncExternalStore(noSubscription, () => window.location.hash, () => null);
  const journey = useMemo(() => (hash === null ? null : decodeJourney(hash)), [hash]);
  const failed = hash !== null && journey === null;

  useEffect(() => {
    if (!journey || done.current) return;
    done.current = true;
    saveJourney(journey);
    router.replace(`/plan/${journey.id}/${journey.step}`);
  }, [journey, router]);

  if (!failed) {
    return (
      <main id="main" className="grid min-h-dvh place-items-center text-ink-2" aria-busy="true">
        <p>Opening the shared journey…</p>
      </main>
    );
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className="site-container py-20">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-medium">This link could not be opened</h1>
          <p className="mt-4 text-lg text-ink-2">
            It may have been cut short when it was copied. Ask for the link again, or plan the journey here.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/plan/new" className={buttonStyles("primary", "lg")}>
              Plan a journey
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
