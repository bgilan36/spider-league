import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, LocateFixed, Minus, Plus } from "lucide-react";
import LoadFailed from "@/components/LoadFailed";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/ui/section-heading";
import Segmented from "@/components/ui/segmented";
import SmallPhoto from "@/components/visual/SmallPhoto";
import SpeciesName from "@/components/visual/SpeciesName";
import SparButton from "@/components/spar/SparButton";
import { useAuth } from "@/auth/AuthProvider";
import { useToast } from "@/hooks/use-toast";
import { useKept } from "@/hooks/useKept";
import { supabase } from "@/integrations/supabase/client";
import { groupByPlace, kmBetween, nameFor, type Place, type Sighting } from "@/lib/sightings.js";
import { cn } from "@/lib/utils";
import { HEAT_CSS } from "./mapStyle";
import type { MapApi } from "./MapCanvas";

const MapCanvas = lazy(() => import("./MapCanvas"));

type Range = "week" | "month" | "all";
const RANGES: { value: Range; label: string }[] = [{ value: "week", label: "Past week" }, { value: "month", label: "Past month" }, { value: "all", label: "All time" }];
const DAYS: Record<Range, number> = { week: 7, month: 30, all: Infinity };
const spiders = (n: number) => `${n} spider${n === 1 ? "" : "s"}`;
/** Side by side on a phone, stacked in the panel beside the map on a bigger screen. */
const LIST = "scroll-row min-h-0 !gap-2 px-3 pb-3 lg:block lg:flex-1 lg:snap-none lg:space-y-1 lg:overflow-y-auto lg:overflow-x-hidden";
const ITEM = "w-[18.5rem] shrink-0 snap-start lg:w-auto";

/** Spider Spottings Map: a heat map, the busiest places, and the spiders in each. */
export default function SightingsMap() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [range, setRange] = useKept<Range>("map-range", "all");
  const [onlyMine, setOnlyMine] = useKept("map-mine", false);
  const [picked, setPicked] = useState<Sighting[] | null>(null);
  const [near, setNear] = useState(false);
  const [away, setAway] = useState(false);
  const [noMap, setNoMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const api = useRef<MapApi | null>(null);
  const root = useRef<HTMLElement>(null);

  // The map library waits until the map is close to the screen.
  useEffect(() => {
    if (!root.current || near) return;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: "500px" });
    seen.observe(root.current);
    return () => seen.disconnect();
  }, [near]);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["sightings"], enabled: near, staleTime: 5 * 60_000, retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_spider_sightings");
      if (error) throw error;
      return (data ?? []) as Sighting[];
    },
  });

  const shown = useMemo(() => {
    const from = Date.now() - DAYS[range] * 86400000;
    return (data ?? []).filter((s) => (range === "all" || new Date(s.created_at).getTime() >= from) && (!onlyMine || s.owner_id === user?.id));
  }, [data, range, onlyMine, user?.id]);
  const places = useMemo(() => groupByPlace(shown), [shown]);
  const selected = useMemo(() => (picked ? new Set(picked.map((s) => s.id)) : null), [picked]);
  const change = (next: () => void) => { setPicked(null); next(); };

  const pick = useCallback((list: Sighting[]) => {
    setPicked([...list].sort((a, b) => b.power_score - a.power_score));
    api.current?.show(list);
  }, []);
  const back = () => { setPicked(null); api.current?.showAll(); };

  const nearMe = () => {
    if (!navigator.geolocation) return toast({ title: "Your browser can't share a location" });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocating(false);
      const you = { latitude: coords.latitude, longitude: coords.longitude };
      const closest = [...places].sort((a, b) => kmBetween(a, you) - kmBetween(b, you))[0] as Place | undefined;
      const miles = closest ? Math.round(kmBetween(closest, you) * 0.621) : Infinity;
      if (!closest || miles > 60) return toast({ title: "No spiders on the map near you yet", description: closest ? `The closest are in ${closest.town}, ${miles.toLocaleString()} miles away. Yours could be the first.` : "Yours could be the first." });
      setPicked([...closest.spiders].sort((a, b) => b.power_score - a.power_score));
      api.current?.show(closest.spiders, you);
    }, () => { setLocating(false); toast({ title: "We couldn't get your location", description: "Check that location is allowed for this site." }); }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600_000 });
  };

  const loading = !near || isPending;
  const most = places[0]?.spiders.length ?? 1;
  const control = "grid h-10 w-10 place-items-center bg-background/90 text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

  return (
    <section ref={root} aria-labelledby="map-title">
      <SectionHeading
        id="map-title"
        title="Spider Spottings Map"
        hint={isError ? undefined : loading ? "Loading sightings…" : shown.length === 0 ? "Add a location to your next catch to put it here." : `${spiders(shown.length)} in ${places.length} place${places.length === 1 ? "" : "s"}.${noMap ? "" : " Tap a spot to see who's there."}`}
        className="flex-col items-stretch sm:flex-row sm:items-end"
        action={isError ? undefined : <Segmented label="Period" value={range} onChange={(r) => change(() => setRange(r))} options={RANGES} className="w-full sm:w-auto" />}
      />
      {isError ? <LoadFailed what="The map" onRetry={refetch} /> : <div className="overflow-hidden rounded-2xl bg-card lg:grid lg:h-[31rem] lg:grid-cols-[minmax(0,1fr)_20rem]">
        {!noMap && (
          <div className="sightings-map relative isolate h-[21rem] bg-[#090d16] sm:h-[25rem] lg:h-auto" role="region" aria-label="Map of spider sightings">
            {data && <Suspense fallback={null}><MapCanvas everything={data} sightings={shown} selected={selected} api={api} onPick={pick} onAway={setAway} onFail={() => setNoMap(true)} /></Suspense>}
            {data && (
              <>
                <button type="button" aria-pressed={onlyMine} onClick={() => change(() => setOnlyMine((v) => !v))} className={cn("absolute left-3 top-3 min-h-10 rounded-lg px-3.5 text-sm font-semibold transition-colors", onlyMine ? "bg-primary text-primary-foreground" : "bg-background/90 hover:bg-secondary")}>Only mine</button>
                <div className="absolute right-3 top-3 flex flex-col divide-y divide-border overflow-hidden rounded-lg">
                  <button type="button" className={control} onClick={() => api.current?.zoom(1)} aria-label="Zoom in"><Plus className="h-5 w-5" /></button>
                  <button type="button" className={control} onClick={() => api.current?.zoom(-1)} aria-label="Zoom out"><Minus className="h-5 w-5" /></button>
                  <button type="button" className={control} onClick={nearMe} disabled={locating} aria-label="Spiders near me">{locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5" />}</button>
                </div>
                {away && shown.length > 0 && <button type="button" onClick={back} className="absolute bottom-3 left-1/2 min-h-10 -translate-x-1/2 rounded-full bg-foreground px-4 text-sm font-semibold text-background hover:bg-foreground/90">Show all</button>}
                <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-md bg-background/85 px-2.5 py-1.5 text-xs sm:block" aria-hidden>
                  <span className="mb-1 block h-1.5 w-24 rounded-full" style={{ background: HEAT_CSS }} />
                  <span className="flex justify-between text-muted-foreground"><span>Fewer</span><span>More</span></span>
                </div>
              </>
            )}
            {loading && <div role="status" className="absolute inset-0 grid place-items-center text-sm text-muted-foreground"><span className="flex items-center gap-2"><Loader2 className="h-5 w-5 animate-spin" />Loading the map</span></div>}
          </div>
        )}

        <div className="flex min-h-0 min-w-0 flex-col">
          {loading ? (
            <div className="hidden space-y-2 p-4 lg:block">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-secondary/60" />)}</div>
          ) : shown.length === 0 ? (
            <div className="space-y-3 p-5">
              <p className="text-sm">{onlyMine ? (range === "all" ? "None of your spiders are on the map. Add a location when you upload the next one." : "None of yours in this period.") : "Nothing on the map in this period."}</p>
              {range !== "all" ? <Button variant="outline" size="sm" onClick={() => change(() => setRange("all"))}>Show all time</Button> : <Button asChild size="sm"><Link to="/upload">Upload a spider</Link></Button>}
            </div>
          ) : picked ? (
            <>
              <div className="flex items-center gap-1 p-3 pb-2">
                <button type="button" onClick={back} aria-label="Back to all places" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="h-5 w-5" /></button>
                <h3 className="min-w-0 truncate font-semibold">{nameFor(picked)}</h3>
                <span className="ml-auto shrink-0 pr-2 text-sm text-muted-foreground">{spiders(picked.length)}</span>
              </div>
              <ul className={LIST}>
                {picked.map((s) => (
                  <li key={s.id} className={cn(ITEM, "flex items-center gap-2 rounded-lg bg-background/50 p-2 lg:bg-transparent")}>
                    <Link to={`/spiders/${s.id}`} className="group flex min-w-0 flex-1 items-center gap-3">
                      <SmallPhoto src={s.image_url} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2"><span className="truncate text-sm font-semibold group-hover:underline">{s.nickname}</span><span className="font-score shrink-0 font-bold">{s.power_score}</span></span>
                        <SpeciesName species={s.species} scientific={false} className="block truncate text-sm" />
                      </span>
                    </Link>
                    {s.owner_id !== user?.id && <SparButton spider={s} label="Spar" size="sm" variant="secondary" className="shrink-0 px-4 [&_svg]:hidden" />}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <h3 className="px-5 pb-2 pt-4 text-sm font-medium text-muted-foreground">Busiest places</h3>
              <ul className={LIST}>
                {places.map((p) => (
                  <li key={p.key} className={ITEM}>
                    <button type="button" onClick={() => pick(p.spiders)} className="flex w-full items-center gap-3 rounded-lg bg-background/50 p-2 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:bg-transparent">
                      <SmallPhoto src={p.top.image_url} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.town}</span>
                        <span className="block truncate text-sm text-muted-foreground">{p.region || " "}</span>
                        <span className="mt-1 block h-1 overflow-hidden rounded-full" style={{ width: `${Math.max(6, (p.spiders.length / most) * 100)}%` }}><span className="block h-full" style={{ background: HEAT_CSS, width: `${(most / p.spiders.length) * 100}%` }} /></span>
                      </span>
                      <span className="font-score shrink-0 pr-1 text-xl font-bold">{p.spiders.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>}
    </section>
  );
}
