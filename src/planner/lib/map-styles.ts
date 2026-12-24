import type { ExpressionSpecification, LayerSpecification, SourceSpecification, StyleSpecification } from "maplibre-gl";
import type { MapView } from "@/planner/components/map-chrome";

const LIBERTY_URL = "https://tiles.openfreemap.org/styles/liberty";

const IMAGERY: SourceSpecification = {
  type: "raster",
  tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
  tileSize: 256,
  maxzoom: 19,
  attribution: "Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community",
};

// English first, so labels read the same across India, the Gulf and beyond.
const ENGLISH_NAME: ExpressionSpecification = ["coalesce", ["get", "name_en"], ["get", "name:latin"], ["get", "name"]];

let liberty: Promise<StyleSpecification> | null = null;

function loadLiberty(): Promise<StyleSpecification> {
  liberty ??= fetch(LIBERTY_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Map style ${res.status}`);
      return res.json() as Promise<StyleSpecification>;
    })
    .then((style) => ({
      ...style,
      layers: style.layers.map((layer) => {
        if (layer.type !== "symbol" || !layer.layout?.["text-field"]) return layer;
        if (!JSON.stringify(layer.layout["text-field"]).includes("name")) return layer;
        return { ...layer, layout: { ...layer.layout, "text-field": ENGLISH_NAME } };
      }),
    }))
    .catch((error) => {
      liberty = null;
      throw error;
    });
  return liberty;
}

const HYBRID_ROADS = /^(road|bridge)_(motorway|trunk_primary|secondary_tertiary)$/;
const HYBRID_LABELS = /^(label_|highway-name|highway-shield|road_shield|airport$|water_name)/;

function forImagery(layer: LayerSpecification): LayerSpecification {
  if (layer.type === "symbol") {
    return {
      ...layer,
      paint: { ...layer.paint, "text-color": "#ffffff", "text-halo-color": "rgba(10, 20, 18, 0.85)", "text-halo-width": 1.6 },
    };
  }
  if (layer.type === "line") {
    return { ...layer, paint: { ...layer.paint, "line-opacity": 0.55 } };
  }
  return layer;
}

export async function styleFor(view: MapView): Promise<StyleSpecification> {
  const base = await loadLiberty();
  if (view === "standard") return base;

  const imagery: LayerSpecification = { id: "imagery", type: "raster", source: "imagery" };
  if (view === "satellite") {
    return {
      version: 8,
      glyphs: base.glyphs,
      sources: { imagery: IMAGERY },
      layers: [{ id: "background", type: "background", paint: { "background-color": "#0e1b18" } }, imagery],
    };
  }

  const overlay = base.layers
    .filter((l) => HYBRID_ROADS.test(l.id) || HYBRID_LABELS.test(l.id) || l.id.startsWith("boundary"))
    .map(forImagery);
  return { ...base, sources: { ...base.sources, imagery: IMAGERY }, layers: [imagery, ...overlay] };
}
