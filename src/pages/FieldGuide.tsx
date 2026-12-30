import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import PageMeta from "@/components/PageMeta";
import GuideCard from "@/components/dex/GuideCard";
import SpeciesSheet from "@/components/dex/SpeciesSheet";
import JoinCard from "@/components/share/JoinCard";
import ShareButton from "@/components/share/ShareButton";
import { Input } from "@/components/ui/input";
import { Page, PageTitle } from "@/components/ui/page";
import SectionHeading from "@/components/ui/section-heading";
import Segmented from "@/components/ui/segmented";
import { supabase } from "@/integrations/supabase/client";
import type { ShareMoment } from "@/lib/share/moments";
import { biteOf, buildGuide, COMMON_TOTAL, type Bite, type Catch, type GuideEntry } from "@/lib/spiderDex/guide";
import { useSpeciesLibrary } from "@/lib/spiderDex/useSpeciesReference";
import { isStarterSpider } from "@/lib/tournament";

type Show = "all" | "found" | "missing";
const GRID = "grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5";
const SELECT = "h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base lg:flex-none lg:text-sm";

/** Every species in one place: what it looks like and where it lives, with the player's own catches filled in. */
export default function FieldGuide() {
  const { user } = useAuth();
  const { data: library, isLoading, isError } = useSpeciesLibrary();
  const mine = useQuery({
    enabled: !!user,
    queryKey: ["guide-catches", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("spiders").select("id, nickname, species, image_url, power_score, created_at").eq("owner_id", user!.id).eq("is_approved", true);
      if (error) throw error;
      return (data as Catch[]).filter((s) => !isStarterSpider(s));
    },
  });
  const [show, setShow] = useState<Show>("all");
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("");
  const [bite, setBite] = useState<Bite | "">("");
  const [params, setParams] = useSearchParams();

  const guide = useMemo(() => buildGuide(library ?? [], mine.data ?? []), [library, mine.data]);
  const families = useMemo(() => [...new Set((library ?? []).map((s) => s.family))].sort(), [library]);
  const q = query.trim().toLowerCase();
  const matches = (e: GuideEntry) => {
    const s = e.species, found = e.catches.length > 0;
    if ((show === "found" && !found) || (show === "missing" && found)) return false;
    if (family && s?.family !== family) return false;
    if (bite && (!s || biteOf(s.danger) !== bite)) return false;
    return !q || `${e.name} ${s ? `${s.scientific_name} ${s.family} ${s.habitat} ${s.us_range}` : ""} ${e.catches.map((c) => c.nickname).join(" ")}`.toLowerCase().includes(q);
  };
  const entries = guide.entries.filter(matches), others = guide.others.filter(matches);
  const open = params.get("species");
  const active = open ? [...guide.entries, ...guide.others].find((e) => e.slug === open) ?? null : null;
  const loading = isLoading || (!!user && mine.isPending);

  const share = useMemo((): ShareMoment | null => {
    const found = guide.entries.filter((e) => e.common && e.catches.length);
    return found.length ? { kind: "dex", found: guide.commonFound, total: COMMON_TOTAL, photos: found.map((e) => e.catches[0].image_url), latest: `${found[0].species!.scientific_name} (${found[0].name})` } : null;
  }, [guide]);

  return (
    <Page>
      <PageMeta title="Spider field guide" path="/species" description="Photos, habitats, ranges and field marks for the spiders of North America, and the ones you've found." />
      <PageTitle title="Field guide" action={<ShareButton moment={share} />}>
        {library?.length ?? "The"} spiders of North America: how to spot them and where to look.{user && " Catch one and your photo fills its spot."}
      </PageTitle>

      {user && !loading && (
        <div className="mb-8 flex items-center gap-5 rounded-2xl bg-card p-5 sm:gap-7 sm:p-6">
          <p className="shrink-0"><span className="font-score block text-4xl font-bold leading-none">{guide.found}</span><span className="mt-1.5 block text-sm text-muted-foreground">species found</span></p>
          <div className="min-w-0 flex-1">
            <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={guide.commonFound} aria-valuemin={0} aria-valuemax={COMMON_TOTAL} aria-label="Common species found"><div className="h-full rounded-full bg-primary" style={{ width: `${(guide.commonFound / COMMON_TOTAL) * 100}%` }} /></div>
            <p className="mt-2 text-sm text-muted-foreground">{guide.commonFound} of the {COMMON_TOTAL} most common</p>
          </div>
        </div>
      )}
      {!user && <div className="mb-8 empty:hidden"><JoinCard title="Seen one of these?" /></div>}

      <div className="mb-7 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative lg:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" placeholder="Name, habitat or state" aria-label="Search the guide" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
        </div>
        {user && <Segmented label="Show" value={show} onChange={setShow} options={[{ value: "all", label: "All" }, { value: "found", label: "Caught" }, { value: "missing", label: "Still to find" }]} />}
        <div className="flex gap-3 lg:ml-auto">
          <select value={family} onChange={(e) => setFamily(e.target.value)} aria-label="Family" className={SELECT}>
            <option value="">All families</option>
            {families.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select value={bite} onChange={(e) => setBite(e.target.value as Bite | "")} aria-label="Bite" className={SELECT}>
            <option value="">Any bite</option><option value="harmless">Harmless</option><option value="mild">Mild bite</option><option value="dangerous">Dangerous bite</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className={GRID} role="status" aria-label="Loading the field guide">{Array.from({ length: 10 }, (_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-card" />)}</div>
      ) : isError ? (
        <p className="rounded-xl border border-dashed border-input p-8 text-center text-muted-foreground">The field guide didn't load. Check your connection and try again.</p>
      ) : entries.length + others.length === 0 ? (
        <p className="rounded-xl border border-dashed border-input p-8 text-center text-muted-foreground">Nothing matches. Try another name or fewer filters.</p>
      ) : (
        <>
          <div className={GRID}>{entries.map((e) => <GuideCard key={e.slug} entry={e} collecting={!!user} onOpen={() => setParams({ species: e.slug })} />)}</div>
          {others.length > 0 && (
            <section className="mt-14" aria-labelledby="others-title">
              <SectionHeading id="others-title" title="Your other finds" hint="Not in the guide, or the photo only shows the family." />
              <div className={GRID}>{others.map((e) => <GuideCard key={e.slug} entry={e} collecting onOpen={() => setParams({ species: e.slug })} />)}</div>
            </section>
          )}
        </>
      )}
      <SpeciesSheet entry={active} signedIn={!!user} onClose={() => setParams({}, { replace: true })} />
    </Page>
  );
}
