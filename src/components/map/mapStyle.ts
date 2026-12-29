import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

/** Low to high. Reads on the dark map, and in order for color-blind players: it only ever gets lighter. */
export const HEAT = ["#8b2fd6", "#d0329c", "#ff5a4f", "#ffa22e", "#fff2ad"] as const;
export const HEAT_CSS = `linear-gradient(90deg, ${HEAT.join(", ")})`;

const LAND = "#2b374d", WATER = "#090d16", PARK = "#2a4047", HALO = "#111827";
const name: ExpressionSpecification = ["coalesce", ["get", "name_en"], ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];
// With no font server in the style, labels are drawn in the app's own typeface.
const REGULAR = ["Archivo", "Archivo"], BOLD = ["Archivo Bold", "Archivo"];

/**
 * A dark base map in the app's colors: near-black water, clearly lighter land, bright borders.
 * The map data is OpenStreetMap, served by OpenFreeMap, which needs no key and allows commercial use.
 */
export const BASE_STYLE: StyleSpecification = {
  version: 8,
  sources: { base: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
  layers: [
    { id: "land", type: "background", paint: { "background-color": LAND } },
    { id: "park", type: "fill", source: "base", "source-layer": "landuse", filter: ["==", ["get", "class"], "park"], paint: { "fill-color": PARK } },
    { id: "park-area", type: "fill", source: "base", "source-layer": "park", minzoom: 6, paint: { "fill-color": PARK, "fill-opacity": 0.7 } },
    { id: "water", type: "fill", source: "base", "source-layer": "water", filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "fill-color": WATER } },
    { id: "river", type: "line", source: "base", "source-layer": "waterway", minzoom: 7, paint: { "line-color": WATER, "line-width": ["interpolate", ["linear"], ["zoom"], 7, 0.5, 12, 2] } },
    { id: "road", type: "line", source: "base", "source-layer": "transportation", minzoom: 9, filter: ["match", ["get", "class"], ["primary", "secondary", "tertiary"], true, false], paint: { "line-color": "#42526f", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.5, 13, 2.5] } },
    { id: "highway", type: "line", source: "base", "source-layer": "transportation", minzoom: 5, filter: ["match", ["get", "class"], ["motorway", "trunk"], true, false], paint: { "line-color": "#5b7099", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.6, 13, 4] } },
    { id: "state", type: "line", source: "base", "source-layer": "boundary", minzoom: 2.5, filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#5f7396", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.7, 10, 2] } },
    { id: "country", type: "line", source: "base", "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#a9bad8", "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.6, 6, 1.6, 12, 2.5] } },
  ],
};

/** Drawn after the heat, so names stay readable on top of it. */
export const LABELS: StyleSpecification["layers"] = [
  { id: "label-country", type: "symbol", source: "base", "source-layer": "place", maxzoom: 5.5, filter: ["==", ["get", "class"], "country"], layout: { "text-field": name, "text-font": BOLD, "text-size": ["interpolate", ["linear"], ["zoom"], 1, 11, 5, 16], "text-max-width": 7 }, paint: { "text-color": "#c8d4ea", "text-halo-color": HALO, "text-halo-width": 1.5 } },
  { id: "label-state", type: "symbol", source: "base", "source-layer": "place", minzoom: 3.6, maxzoom: 7, filter: ["==", ["get", "class"], "state"], layout: { "text-field": name, "text-font": REGULAR, "text-size": ["interpolate", ["linear"], ["zoom"], 3.6, 11, 7, 15], "text-max-width": 7 }, paint: { "text-color": "#a8b7d2", "text-halo-color": HALO, "text-halo-width": 1.5 } },
  { id: "label-town", type: "symbol", source: "base", "source-layer": "place", minzoom: 8.5, filter: ["match", ["get", "class"], ["town", "village", "suburb", "neighbourhood"], true, false], layout: { "text-field": name, "text-font": REGULAR, "text-size": 12.5, "text-max-width": 8 }, paint: { "text-color": "#d5dff0", "text-halo-color": HALO, "text-halo-width": 1.5 } },
  { id: "label-city", type: "symbol", source: "base", "source-layer": "place", minzoom: 4, filter: ["==", ["get", "class"], "city"], layout: { "text-field": name, "text-font": BOLD, "text-size": ["interpolate", ["linear"], ["zoom"], 4, 11.5, 11, 17], "symbol-sort-key": ["coalesce", ["get", "rank"], 99], "text-max-width": 8 }, paint: { "text-color": "#ffffff", "text-halo-color": HALO, "text-halo-width": 1.6 } },
];

/**
 * How strongly each spider heats the map, given the fullest spot in view. A lone spider next to a
 * busy town stays violet while the town goes white-hot, at every zoom level.
 */
export const heatStrength = (fullest: number) => Math.max(0.03, Math.min(1, 5.5 / Math.max(1, fullest)));

export const heatPaint = (fullest: number) => ({
  "heatmap-weight": 1,
  "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 0, 22, 3, 42, 6, 58, 9, 74, 12, 110] as ExpressionSpecification,
  "heatmap-intensity": heatStrength(fullest),
  "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], 0, 1, 8, 0.85, 12, 0.6] as ExpressionSpecification,
  "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(139,47,214,0)", 0.05, "rgba(139,47,214,0.6)", 0.16, HEAT[0], 0.36, HEAT[1], 0.58, HEAT[2], 0.8, HEAT[3], 1, HEAT[4]] as ExpressionSpecification,
});
