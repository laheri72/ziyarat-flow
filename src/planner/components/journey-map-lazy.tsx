import { Suspense, lazy } from "react";
import type { JourneyMapProps } from "./map-chrome";

// MapLibre is large, so the map loads only when a page that shows one is opened.
const OsmMap = lazy(() => import("./journey-map").then((m) => ({ default: m.JourneyMap })));

const loading = (
  <div className="grid h-full min-h-64 place-items-center bg-[#e9ece6] text-ink-2">
    <span className="animate-pulse">Loading map…</span>
  </div>
);

export function JourneyMap(props: JourneyMapProps) {
  return (
    <Suspense fallback={loading}>
      <OsmMap {...props} />
    </Suspense>
  );
}

export { routeOf } from "./map-chrome";
export type { MapCandidate, MapStop } from "./map-chrome";
