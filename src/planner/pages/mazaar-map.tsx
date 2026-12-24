
import { JourneyMap, type MapCandidate, type MapStop } from "@/planner/components/journey-map-lazy";

export function MazaarMap({ stop, neighbours }: { stop: MapStop; neighbours: MapCandidate[] }) {
  return (
    <div className="h-72">
      <JourneyMap label={`Map showing ${stop.name}`} stops={[stop]} lines={[]} candidates={neighbours} className="h-full w-full" />
    </div>
  );
}
