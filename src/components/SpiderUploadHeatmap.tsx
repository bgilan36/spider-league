import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.heat";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, Loader2, MapPin, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";

type Range = "week" | "month" | "all";
type HeatPoint = [number, number, number];

const RANGE_LABELS: Record<Range, string> = {
  week: "Past week",
  month: "Past month",
  all: "All time",
};

function fitMapToSightings(map: L.Map, points: HeatPoint[]) {
  map.invalidateSize({ pan: false });
  if (!points.length) {
    map.setView([20, 0], 2, { animate: false });
    return;
  }
  map.fitBounds(
    L.latLngBounds(points.map(([lat, lng]) => L.latLng(lat, lng))),
    { padding: [36, 36], maxZoom: points.length === 1 ? 7 : 5, animate: false },
  );
}

export default function SpiderUploadHeatmap() {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const heatRef = useRef<L.Layer | null>(null);
  const pointsRef = useRef<HeatPoint[]>([]);
  const [range, setRange] = useState<Range>("all");
  const [loading, setLoading] = useState(true);
  const [count, setCount] = useState(0);
  const [globalCount, setGlobalCount] = useState<number | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [statsRetry, setStatsRetry] = useState(0);
  const [dataRetry, setDataRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("get_heatmap_stats");
      if (cancelled) return;
      if (error) {
        setStatsError(true);
        setLoading(false);
        return;
      }
      setStatsError(false);
      setGlobalCount(Number((data?.[0] as { mapped_count?: number } | undefined)?.mapped_count ?? 0));
    })();
    return () => { cancelled = true; };
  }, [statsRetry]);

  // Initialize the map once its container is visible.
  useEffect(() => {
    if (globalCount === null || globalCount < 10 || !mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current, {
      worldCopyJump: true,
      zoomControl: true,
      scrollWheelZoom: false,
    }).setView([20, 0], 2);

    // Esri's keyless canvas avoids CARTO's API-key-only placeholder tiles.
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Esri, HERE, Garmin, &copy; OpenStreetMap contributors",
        maxZoom: 16,
      },
    ).addTo(map);

    map.on("click", async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const zoom = map.getZoom();
      const radius = zoom >= 10 ? 0.15 : zoom >= 6 ? 0.6 : 2.5;
      const { data, error } = await supabase.rpc("get_top_spider_in_area", {
        p_lat: lat,
        p_lng: lng,
        p_radius_deg: radius,
      });
      if (error || !data || (data as unknown[]).length === 0) return;
      const r = (data as any[])[0];
      const cityHref = r.city_key
        ? `/leaderboard?city=${encodeURIComponent(r.city_key)}`
        : "/leaderboard";
      L.popup({ maxWidth: 260 })
        .setLatLng([lat, lng])
        .setContent(
          `<div class="heat-popup">
            <div class="heat-popup-spider">
              <img src="${escapeHtml(r.image_url || "")}" alt="" />
              <div>
                <div class="heat-popup-name">${escapeHtml(r.nickname || "Spider")}</div>
                <div class="heat-popup-meta">${escapeHtml(r.location_name || "Unknown area")}</div>
                <div class="heat-popup-meta">⚡ ${Number(r.power_score) || 0} · top of ${Number(r.area_count) || 0} nearby</div>
              </div>
            </div>
            <a href="${escapeHtml(cityHref)}" class="heat-popup-link">View city leaderboard →</a>
          </div>`,
        )
        .openOn(map);
    });

    mapRef.current = map;
    const resizeObserver = new ResizeObserver(() => {
      // Re-fit after a phone rotation or desktop resize so sightings stay in view.
      fitMapToSightings(map, pointsRef.current);
    });
    resizeObserver.observe(mapEl.current);
    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      heatRef.current = null;
      pointsRef.current = [];
    };
  }, [globalCount]);

  // Fetch and render heat data. Every range gets its own fit so filtering never
  // leaves the map looking at an empty part of the world.
  useEffect(() => {
    if (globalCount === null || globalCount < 10) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(false);
      const daysBack = range === "week" ? 7 : range === "month" ? 30 : null;
      const { data, error } = await supabase.rpc("get_spider_upload_heatmap", { days_back: daysBack });
      if (cancelled) return;
      if (error) {
        console.error("Heatmap fetch error", error);
        setLoadError(true);
        setLoading(false);
        return;
      }

      const points: HeatPoint[] = (data || [])
        .filter((s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
        .map((s) => [s.latitude, s.longitude, 1]);
      pointsRef.current = points;
      setCount(points.length);

      const map = mapRef.current;
      if (map) {
        if (heatRef.current) {
          map.removeLayer(heatRef.current);
          heatRef.current = null;
        }
        fitMapToSightings(map, points);
        if (points.length) {
          // @ts-expect-error leaflet.heat adds heatLayer to Leaflet at runtime.
          heatRef.current = L.heatLayer(points, {
            radius: 30,
            blur: 18,
            minOpacity: 0.55,
            maxZoom: 12,
            gradient: {
              0.1: "#1e3a8a",
              0.3: "#2563eb",
              0.5: "#10b981",
              0.7: "#facc15",
              0.85: "#f97316",
              1.0: "#dc2626",
            },
          }).addTo(map);
        }
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [range, globalCount, dataRetry]);

  if (statsError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <MapPin className="h-5 w-5 text-primary" /> Spider Upload Heat Map
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="flex items-center gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4 shrink-0 text-destructive" /> The map couldn't load. Your sightings are still saved.
          </p>
          <Button variant="outline" onClick={() => { setStatsError(false); setLoading(true); setStatsRetry((n) => n + 1); }}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  if (globalCount !== null && globalCount < 10) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <MapPin className="h-5 w-5 text-primary" /> Put your city on the map
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm text-muted-foreground">
            We need <strong className="text-foreground">{10 - globalCount}</strong> more spider{10 - globalCount === 1 ? "" : "s"} with locations before the global heat map unlocks. Tag your next spider's location to help kickstart your city's league.
          </p>
          <Button asChild>
            <Link to="/upload"><Upload className="mr-2 h-4 w-4" />Upload a spider</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="gap-3 pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <MapPin className="h-5 w-5 shrink-0 text-primary" />
            Spider Upload Heat Map <span className="text-xs font-normal text-muted-foreground">beta</span>
          </CardTitle>
          <div className="flex w-full gap-1 rounded-lg bg-muted p-1 sm:w-auto" aria-label="Heat map time range">
            {(Object.keys(RANGE_LABELS) as Range[]).map((r) => (
              <Button
                key={r}
                variant={range === r ? "default" : "ghost"}
                size="sm"
                aria-pressed={range === r}
                className="h-11 flex-1 px-3 text-xs sm:flex-none md:h-10"
                onClick={() => setRange(r)}
              >
                {RANGE_LABELS[r]}
              </Button>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {loading
            ? "Loading sightings…"
            : loadError
              ? "Sightings couldn't be refreshed."
              : `${count} spider${count === 1 ? "" : "s"} mapped · tap a hotspot to see its top spider`}
        </p>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {loadError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
            <Button variant="outline" size="sm" onClick={() => setDataRetry((n) => n + 1)}>Retry</Button>
          </div>
        )}
        <div className="relative overflow-hidden rounded-xl border border-border bg-muted">
          <div
            ref={mapEl}
            className="h-[320px] w-full bg-muted sm:h-[380px]"
            role="region"
            aria-label="Map of shared spider sightings"
          />
          {!loading && !loadError && count === 0 && globalCount !== null && globalCount >= 10 && (
            <div className="pointer-events-none absolute left-1/2 top-4 z-[500] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-lg border border-border bg-card px-4 py-3 text-center text-sm text-card-foreground shadow-md">
              No shared sightings in this period. Try a wider time range.
            </div>
          )}
          {loading && (
            <div role="status" className="absolute inset-0 z-[500] flex items-center justify-center gap-2 bg-background/60 text-sm text-foreground backdrop-blur-sm">
              <Loader2 className="h-5 w-5 animate-spin text-primary" /> Loading map…
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function escapeHtml(s: string) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c] as string));
}
