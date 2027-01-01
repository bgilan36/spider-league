import { noSmall, smallPhoto } from "@/lib/smallPhoto";
import { useEffect, useRef, type MutableRefObject } from "react";
import { AttributionControl, LngLatBounds, Map as MapLibre, Marker, type GeoJSONSource } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import { boundsOf, clusterAt, nameFor, type Sighting, type Spot } from "@/lib/sightings.js";
import { BASE_STYLE, heatPaint, heatStrength, LABELS } from "./mapStyle";

export interface MapApi {
  showAll: () => void;
  show: (spiders: Sighting[], you?: { latitude: number; longitude: number }) => void;
  zoom: (by: 1 | -1) => void;
}

/** Zoomed out, the heat does the talking. From here in there's room for photos. */
const PHOTO_ZOOM = 6.5;
const PADDING = { top: 60, bottom: 50, left: 50, right: 80 };

const toGeo = (sightings: Sighting[]): FeatureCollection => ({
  type: "FeatureCollection",
  features: sightings.map((s) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [s.longitude, s.latitude] } })),
});

function spotButton(spot: Spot, photos: boolean) {
  const n = spot.spiders.length;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "map-spot";
  const where = nameFor(spot.spiders);
  button.title = where;
  button.setAttribute("aria-label", n > 1 ? `${where}: ${n} spiders` : `${spot.top.nickname}, ${where}`);
  const face = document.createElement("span");
  if (photos) {
    face.className = "map-photo";
    const show = (url: string) => { face.style.backgroundImage = `url(${JSON.stringify(url)})`; }, small = smallPhoto(spot.top.image_url);
    if (small === spot.top.image_url) show(small);
    else { const copy = new Image(); copy.onload = () => show(small); copy.onerror = () => { noSmall(spot.top.image_url); show(spot.top.image_url); }; copy.src = small; }
    if (n > 1) { const b = document.createElement("b"); b.textContent = String(n); face.append(b); }
  } else if (n > 1) {
    face.className = "map-count";
    face.textContent = String(n);
  } else face.className = "map-dot";
  button.append(face);
  return button;
}

/** The map itself. Loaded only when it's about to be seen, because the library is large. */
export default function MapCanvas({ everything, sightings, selected, api, onPick, onAway, onFail }: {
  everything: Sighting[]; sightings: Sighting[]; selected: Set<string> | null; api: MutableRefObject<MapApi | null>;
  onPick: (spiders: Sighting[]) => void; onAway: (away: boolean) => void; onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef({ everything, sightings, selected, onPick, onAway });
  now.current = { everything, sightings, selected, onPick, onAway };
  const sync = useRef<() => void>(() => {});
  const mapRef = useRef<MapLibre | null>(null);
  const home = useRef(true);

  useEffect(() => {
    if (!box.current) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    /** What "all" means right now. An empty filter keeps the whole map in view. */
    const framed = () => (now.current.sightings.length ? now.current.sightings : now.current.everything);
    const start = boundsOf(framed());
    let map: MapLibre;
    try {
      map = new MapLibre({
        container: box.current,
        style: {
          ...BASE_STYLE,
          sources: { ...BASE_STYLE.sources, sightings: { type: "geojson", data: toGeo(now.current.sightings) } },
          layers: [...BASE_STYLE.layers, { id: "heat", type: "heatmap", source: "sightings", paint: heatPaint(1) }, ...LABELS],
        },
        ...(start ? { bounds: start, fitBoundsOptions: { padding: PADDING, maxZoom: 9 } } : { center: [-98, 39], zoom: 3 }),
        minZoom: 1, maxZoom: 12, maxPitch: 0,
        // The page scrolls past the map. Zooming takes two fingers, or a key held while scrolling.
        cooperativeGestures: true,
        dragRotate: false, pitchWithRotate: false, touchPitch: false,
        attributionControl: false,
      });
    } catch {
      onFail(); // no WebGL here: the list of places still works
      return;
    }
    mapRef.current = map;
    map.addControl(new AttributionControl({ compact: true }), "bottom-right");
    // The map's credits show in full first, then fold into their button.
    const credits = box.current.querySelector(".maplibregl-ctrl-attrib");
    const fold = window.setTimeout(() => { credits?.classList.remove("maplibregl-compact-show"); credits?.removeAttribute("open"); }, 6000);
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();

    const away = (is: boolean) => { home.current = !is; now.current.onAway(is); };
    const fit = (list: { latitude: number; longitude: number }[], maxZoom: number, animate = true) => {
      const b = boundsOf(list as Sighting[]);
      if (b) map.fitBounds(b, { padding: PADDING, maxZoom, duration: calm || !animate ? 0 : 900 });
    };

    const markers = new Map<string, { marker: Marker; el: HTMLElement; spot: Spot }>();
    let drawnAt = -1;
    const draw = () => {
      const zoom = map.getZoom(), photos = zoom >= PHOTO_ZOOM;
      drawnAt = zoom;
      const view = map.getBounds(), padX = (view.getEast() - view.getWest()) * 0.25, padY = (view.getNorth() - view.getSouth()) * 0.25;
      const near = new LngLatBounds([view.getWest() - padX, Math.max(-90, view.getSouth() - padY)], [view.getEast() + padX, Math.min(90, view.getNorth() + padY)]);
      const wanted = new Set<string>();
      const spots = clusterAt(now.current.sightings, zoom, photos ? 64 : 36).filter((s) => near.contains([s.longitude, s.latitude]));
      if (map.getLayer("heat")) map.setPaintProperty("heat", "heatmap-intensity", heatStrength(spots[0]?.spiders.length ?? 1));
      for (const spot of spots) {
        const key = `${photos ? "p" : "c"}:${spot.spiders.map((s) => s.id).sort().join()}`;
        wanted.add(key);
        let m = markers.get(key);
        if (!m) {
          const el = spotButton(spot, photos);
          el.addEventListener("click", (e) => { e.stopPropagation(); now.current.onPick(spot.spiders); });
          m = { el, spot, marker: new Marker({ element: el }).setLngLat([spot.longitude, spot.latitude]).addTo(map) };
          markers.set(key, m);
        }
        m.el.classList.toggle("is-on", spot.spiders.some((s) => now.current.selected?.has(s.id)));
      }
      for (const [key, m] of markers) if (!wanted.has(key)) { m.marker.remove(); markers.delete(key); }
    };
    sync.current = draw;
    map.once("style.load", draw);
    map.on("moveend", draw);
    map.on("zoom", () => { if (Math.abs(map.getZoom() - drawnAt) > 0.6) draw(); });
    map.on("movestart", (e) => { if ((e as { originalEvent?: Event }).originalEvent) away(true); });
    map.on("resize", () => { if (home.current) fit(framed(), 9, false); });
    draw();

    let you: Marker | null = null;
    api.current = {
      showAll: () => { you?.remove(); you = null; away(false); fit(framed(), 9); },
      show: (spiders, at) => {
        you?.remove(); you = null;
        if (at) {
          const el = document.createElement("div");
          el.className = "map-you";
          el.setAttribute("aria-label", "You");
          you = new Marker({ element: el }).setLngLat([at.longitude, at.latitude]).addTo(map);
        }
        away(true);
        fit(at ? [...spiders, at] : spiders, 11.5);
      },
      zoom: (by) => { away(true); map.easeTo({ zoom: Math.max(1, Math.min(12, map.getZoom() + by)), duration: calm ? 0 : 300 }); },
    };
    return () => { window.clearTimeout(fold); api.current = null; mapRef.current = null; sync.current = () => {}; map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new filter redraws the heat and frames whatever is left.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const map = mapRef.current;
    if (!map) return;
    const apply = () => { (map.getSource("sightings") as GeoJSONSource | undefined)?.setData(toGeo(sightings)); };
    if (map.getSource("sightings")) apply(); else map.once("style.load", apply);
    sync.current();
    api.current?.showAll();
  }, [sightings, api]);
  useEffect(() => { sync.current(); }, [selected]);

  return <div ref={box} className="absolute inset-0" />;
}
