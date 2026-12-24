
import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibre,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  setWorkerUrl,
  type GeoJSONSource,
  type PaddingOptions,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { type MutableRefObject, useEffect, useRef, useState } from "react";
import type { Coord } from "@/planner/lib/geo";
import { styleFor } from "@/planner/lib/map-styles";
import {
  type JourneyMapProps,
  type MapCandidate,
  type MapLine,
  type MapView,
  LINE_COLOR,
  Legend,
  ViewSwitcher,
  detourLabel,
  fitKeyOf,
  readView,
  saveView,
} from "./map-chrome";

setWorkerUrl(workerUrl);

type Props = JourneyMapProps;

const OCTAGON = "M10.62 3h10.76L29 10.62v10.76L21.38 29H10.62L3 21.38V10.62z";

function routeData(lines: MapLine[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lines.map((l) => ({
      type: "Feature",
      properties: { kind: l.kind, key: l.key },
      geometry: { type: "LineString", coordinates: l.geometry.map((c) => [c.lng, c.lat]) },
    })),
  };
}

function addRouteLayers(map: MapLibre, data: GeoJSON.FeatureCollection) {
  if (map.getSource("journey")) return;
  map.addSource("journey", { type: "geojson", data });
  const width = (base: number) => ["interpolate", ["linear"], ["zoom"], 3, base, 10, base * 1.6] as never;
  const kind = (k: string | string[]) =>
    (Array.isArray(k) ? ["in", ["get", "kind"], ["literal", k]] : ["==", ["get", "kind"], k]) as never;
  const round = { "line-join": "round", "line-cap": "round" } as const;

  map.addLayer({ id: "journey-casing", type: "line", source: "journey", filter: kind(["road", "train", "flight"]), layout: round,
    paint: { "line-color": "#ffffff", "line-width": width(7.5), "line-opacity": 0.95 } });
  map.addLayer({ id: "journey-pending", type: "line", source: "journey", filter: kind("pending"), layout: round,
    paint: { "line-color": "#5e6e68", "line-width": width(3), "line-dasharray": [0.6, 2], "line-opacity": 0.7 } });
  map.addLayer({ id: "journey-missing", type: "line", source: "journey", filter: kind("missing"),
    paint: { "line-color": "#9f3a22", "line-width": width(3), "line-dasharray": [2, 2] } });
  map.addLayer({ id: "journey-road", type: "line", source: "journey", filter: kind("road"), layout: round,
    paint: { "line-color": "#b08a3e", "line-width": width(4.5) } });
  map.addLayer({ id: "journey-train", type: "line", source: "journey", filter: kind("train"),
    paint: { "line-color": "#3f4c8c", "line-width": width(4), "line-dasharray": [2.4, 1.6] } });
  map.addLayer({ id: "journey-flight", type: "line", source: "journey", filter: kind("flight"), layout: round,
    paint: { "line-color": "#3f4c8c", "line-width": width(4.5), "line-dasharray": [0.01, 2.2] } });
}

function octagonSvg(size: number, fill: string, stroke: string, text: string, label: string) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" style="display:block;filter:drop-shadow(0 2px 3px rgb(18 48 42 / .35))">
    <path d="${OCTAGON}" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
    ${label ? `<text x="16" y="16" dy=".35em" text-anchor="middle" style="font-family:var(--font-atkinson),sans-serif" font-weight="700" font-size="${label.length > 1 ? 11 : 13}" fill="${text}">${label}</text>` : ""}
  </svg>`;
}

function showCandidate(
  map: MapLibre,
  c: MapCandidate,
  popup: MutableRefObject<Popup | null>,
  toggle: MutableRefObject<((id: string) => void) | undefined>,
) {
  popup.current?.remove();
  const root = document.createElement("div");
  root.className = "max-w-64";
  const detour = toggle.current ? detourLabel(c.detour) : "";
  root.innerHTML = `<p style="font-weight:700;font-size:1.0625rem;line-height:1.3">${escapeHtml(c.name)}</p>
    <p style="color:#3d5650;font-size:.9375rem;margin-top:.125rem">${escapeHtml(c.detail)}</p>
    ${detour ? `<p style="margin-top:.5rem;font-size:.9375rem">${escapeHtml(detour)}</p>` : ""}`;
  if (c.href) {
    const link = document.createElement("a");
    link.href = c.href;
    link.textContent = "Open this mazaar";
    link.className = "mt-2 inline-flex min-h-11 items-center font-semibold underline decoration-zari underline-offset-4";
    root.appendChild(link);
  }
  if (toggle.current) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = c.included ? "Remove from journey" : "Include in journey";
    btn.className = `mt-3 w-full min-h-11 rounded-control px-4 font-semibold ${c.included ? "border border-line-strong bg-surface text-ink" : "bg-ink text-marble"}`;
    btn.addEventListener("click", () => {
      toggle.current?.(c.id);
      popup.current?.remove();
    });
    root.appendChild(btn);
  }
  popup.current = new Popup({ offset: 16, maxWidth: "18rem", focusAfterOpen: true })
    .setLngLat([c.lng, c.lat])
    .setDOMContent(root)
    .addTo(map);
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function JourneyMap({ stops, lines, waypoints = [], candidates = [], onToggleCandidate, label, className = "" }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const markers = useRef<Marker[]>([]);
  const popup = useRef<Popup | null>(null);
  const toggleRef = useRef(onToggleCandidate);
  const dataRef = useRef(routeData(lines));
  const [view, setView] = useState<MapView>("standard");
  // ready: the map exists, so markers and the view can be set. drawn: the style is on screen, so the loading note goes.
  // Neither waits for every tile, which on a slow connection can take many seconds.
  const [ready, setReady] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    toggleRef.current = onToggleCandidate;
  });

  useEffect(() => {
    if (!container.current) return;
    const initialView = readView();
    setView(initialView);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    let cancelled = false;

    styleFor(initialView)
      .then((style) => {
        if (cancelled || !container.current) return;
        const map = new MapLibre({
          container: container.current,
          style,
          center: [74, 22],
          zoom: 4,
          maxPitch: 0,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          cooperativeGestures: coarse,
          attributionControl: false,
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new NavigationControl({ showCompass: false }), "top-right");
        map.addControl(new ScaleControl({ unit: "metric" }), "bottom-left");
        map.addControl(new AttributionControl({ compact: true }), "bottom-right");
        map.on("style.load", () => {
          addRouteLayers(map, dataRef.current);
          setDrawn(true);
        });
        map.once("load", () => {
          // The data credit is required, so it stays as a small (i) button rather than a line of text.
          window.setTimeout(() => container.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"), 3000);
        });
        mapRef.current = map;
        setReady(true);
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  function changeView(next: MapView) {
    setView(next);
    saveView(next);
    const map = mapRef.current;
    if (!map) return;
    styleFor(next)
      .then((style) => map.setStyle(style, { diff: false }))
      .catch(() => setFailed(true));
  }

  useEffect(() => {
    const data = routeData(lines);
    dataRef.current = data;
    const source = mapRef.current?.getSource<GeoJSONSource>("journey");
    source?.setData(data);
  }, [lines, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    markers.current.forEach((m) => m.remove());
    markers.current = [];

    for (const c of candidates) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "rounded-full focus-visible:outline-3";
      el.setAttribute("aria-label", `${c.name}, ${c.included ? "included" : "near your route"}. Show details`);
      el.innerHTML = c.included
        ? octagonSvg(26, "#f4ecdb", "#8a6620", "#8a6620", "+")
        : octagonSvg(22, "#ffffff", "#b08a3e", "#8a6620", "");
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        showCandidate(map, c, popup, toggleRef);
      });
      markers.current.push(new Marker({ element: el }).setLngLat([c.lng, c.lat]).addTo(map));
    }

    for (const w of waypoints) {
      const el = document.createElement("div");
      el.title = w.name;
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", w.name);
      el.style.cssText = `width:14px;height:14px;border-radius:9999px;background:#fff;border:3px solid ${LINE_COLOR.train}`;
      markers.current.push(new Marker({ element: el }).setLngLat([w.lng, w.lat]).addTo(map));
    }

    const seen = new Set<string>();
    for (const s of stops) {
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      const el = document.createElement("div");
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", `${s.tone === "start" ? "Start" : `Stop ${s.label}`}: ${s.name}`);
      el.title = s.name;
      el.innerHTML =
        s.tone === "start"
          ? octagonSvg(34, "#12302a", "#f7f7f4", "#f7f7f4", s.label)
          : octagonSvg(32, "#b08a3e", "#ffffff", "#ffffff", s.label);
      markers.current.push(new Marker({ element: el }).setLngLat([s.lng, s.lat]).addTo(map));
    }
  }, [stops, waypoints, candidates, ready]);

  const lastFit = useRef<{ bounds: LngLatBounds; padding: PaddingOptions } | null>(null);
  const userMoved = useRef(false);

  // Keep the journey in view while the layout settles, until the traveller moves the map themselves.
  useEffect(() => {
    const map = mapRef.current;
    const el = container.current;
    if (!map || !el || !ready) return;
    const markMoved = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent) userMoved.current = true;
    };
    map.on("movestart", markMoved);
    const observer = new ResizeObserver(() => {
      map.resize();
      if (lastFit.current && !userMoved.current) {
        map.fitBounds(lastFit.current.bounds, { padding: lastFit.current.padding, maxZoom: 12, duration: 0 });
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      map.off("movestart", markMoved);
    };
  }, [ready]);

  const fitKey = fitKeyOf(stops, lines, candidates);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const points: Coord[] = [...stops, ...lines.flatMap((l) => l.geometry), ...(lines.length === 0 ? candidates : [])];
    if (points.length === 0) return;
    const bounds = new LngLatBounds();
    points.forEach((p) => bounds.extend([p.lng, p.lat]));
    const small = container.current ? container.current.clientWidth < 640 : true;
    const padding = small ? { top: 70, bottom: 48, left: 36, right: 36 } : { top: 90, bottom: 70, left: 70, right: 70 };
    lastFit.current = { bounds, padding };
    userMoved.current = false;
    map.fitBounds(bounds, {
      padding,
      maxZoom: 12,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, ready]);

  return (
    <div className={`relative isolate overflow-hidden bg-[#e9ece6] ${className}`}>
      {/* Inline position: MapLibre's unlayered CSS sets position: relative on this element, overriding utilities. */}
      <div ref={container} style={{ position: "absolute", inset: 0 }} role="region" aria-label={label} />

      <ViewSwitcher view={view} onChange={changeView} />
      <Legend lines={lines} />

      {!drawn && !failed && (
        <div className="absolute inset-0 grid place-items-center text-ink-2" aria-hidden="true">
          <span className="animate-pulse">Loading map…</span>
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-ink-2" role="status">
          The map could not load. Your plan, distances and times are unaffected.
        </div>
      )}
    </div>
  );
}
