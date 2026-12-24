
import { type Coord, fromLngLat } from "@/planner/lib/geo";
import type { Stage } from "@/planner/lib/plan";
import { formatDistance, formatDuration } from "@/planner/lib/travel";

export type MapView = "standard" | "satellite" | "hybrid";

export const MAP_VIEWS: { id: MapView; label: string }[] = [
  { id: "standard", label: "Map" },
  { id: "satellite", label: "Satellite" },
  { id: "hybrid", label: "Hybrid" },
];

export type MapStop = { id: string; name: string; detail: string; lat: number; lng: number; label: string; tone: "start" | "stop" };
export type MapCandidate = {
  id: string;
  name: string;
  detail: string;
  lat: number;
  lng: number;
  included: boolean;
  detour: { km: number; min: number; estimate: boolean } | null;
  href?: string;
};
export type LineKind = "road" | "train" | "flight" | "pending" | "missing";
export type MapLine = { key: string; kind: LineKind; geometry: Coord[] };
// Where the traveller changes from road to rail or air.
export type MapWaypoint = { id: string; name: string; lat: number; lng: number; kind: "station" | "airport" };

export type JourneyMapProps = {
  stops: MapStop[];
  lines: MapLine[];
  waypoints?: MapWaypoint[];
  candidates?: MapCandidate[];
  onToggleCandidate?: (id: string) => void;
  label: string;
  className?: string;
};

// Each planned stage drawn part by part: the drive, the train through its stops, the flight.
export function routeOf(stages: Stage[]): { lines: MapLine[]; waypoints: MapWaypoint[] } {
  const lines: MapLine[] = [];
  const waypoints = new Map<string, MapWaypoint>();
  for (const s of stages) {
    if (!s.plan || s.status !== "ready") {
      lines.push({ key: `${s.key}:${s.status}`, kind: s.status === "pending" ? "pending" : "missing", geometry: s.geometry });
      continue;
    }
    s.plan.parts.forEach((p, i) => {
      const kind: LineKind = p.kind === "drive" ? (p.basis === "road" ? "road" : "missing") : p.kind;
      const choice = p.train?.number ?? (p.flight ? `${p.flight.from}-${p.flight.to}` : "");
      lines.push({ key: `${s.key}:${i}:${kind}:${choice}`, kind, geometry: p.geometry.map(fromLngLat) });
      if (p.kind === "drive") return;
      for (const end of [p.from, p.to]) {
        const id = `${end.lat.toFixed(4)},${end.lng.toFixed(4)}`;
        waypoints.set(id, { id, name: end.name, lat: end.lat, lng: end.lng, kind: p.kind === "train" ? "station" : "airport" });
      }
    });
  }
  return { lines, waypoints: [...waypoints.values()] };
}

export const LINE_COLOR: Record<LineKind, string> = {
  road: "#b08a3e",
  train: "#3f4c8c",
  flight: "#3f4c8c",
  pending: "#5e6e68",
  missing: "#9f3a22",
};

export const fitKeyOf = (stops: MapStop[], lines: MapLine[], candidates: MapCandidate[]) =>
  JSON.stringify([stops.map((s) => s.id), lines.map((l) => l.key), lines.length === 0 ? candidates.map((c) => c.id) : []]);

const VIEW_KEY = "rihlat:map-view";

export function readView(): MapView {
  try {
    const saved = localStorage.getItem(VIEW_KEY);
    return MAP_VIEWS.some((v) => v.id === saved) ? (saved as MapView) : "standard";
  } catch {
    return "standard";
  }
}

export function saveView(view: MapView) {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // Private browsing can refuse storage; the map just forgets the choice.
  }
}

export function detourLabel(detour: MapCandidate["detour"]) {
  if (!detour) return "Working out the detour…";
  const text = `+${formatDistance(detour.km)}, +${formatDuration(detour.min)}`;
  return detour.estimate ? `About ${text} (estimate)` : text;
}

export function ViewSwitcher({ view, onChange }: { view: MapView; onChange: (view: MapView) => void }) {
  return (
    <div role="group" aria-label="Map view" className="absolute left-3 top-3 z-10 flex rounded-control bg-surface/95 p-1 shadow-lift backdrop-blur">
      {MAP_VIEWS.map((v) => (
        <button
          key={v.id}
          type="button"
          aria-pressed={view === v.id}
          onClick={() => onChange(v.id)}
          className={`min-h-10 rounded-[0.625rem] px-3 text-sm font-semibold transition-colors ${
            view === v.id ? "bg-ink text-marble" : "text-ink-2 hover:bg-ink/6 hover:text-ink"
          }`}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}

const LEGEND: { kind: LineKind; label: string; dash?: string; round?: boolean }[] = [
  { kind: "road", label: "Road route" },
  { kind: "train", label: "Train, by its stops", dash: "7 5" },
  { kind: "flight", label: "Flight, estimated", dash: "0.1 6", round: true },
  { kind: "pending", label: "Planning…", dash: "2 5", round: true },
  { kind: "missing", label: "No route found", dash: "5 5" },
];

export function Legend({ lines }: { lines: MapLine[] }) {
  const present = new Set(lines.map((l) => l.kind));
  const items = LEGEND.filter((l) => present.has(l.kind));
  if (items.length === 0) return null;
  return (
    <ul className="absolute bottom-9 right-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap justify-end gap-x-4 gap-y-1 rounded-control bg-surface/95 px-3 py-2 text-sm shadow-lift backdrop-blur">
      {items.map((l) => (
        <li key={l.kind} className="flex items-center gap-2 whitespace-nowrap">
          <svg width="28" height="8" aria-hidden="true">
            <line
              x1="2"
              y1="4"
              x2="26"
              y2="4"
              stroke={LINE_COLOR[l.kind]}
              strokeWidth="4"
              strokeDasharray={l.dash}
              strokeLinecap={l.round ? "round" : "butt"}
            />
          </svg>
          {l.label}
        </li>
      ))}
    </ul>
  );
}
