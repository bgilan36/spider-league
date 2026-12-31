import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import PageMeta from "@/components/PageMeta";
import SiteFooter from "@/components/SiteFooter";
import LoadFailed from "@/components/LoadFailed";
import GuideCard from "@/components/dex/GuideCard";
import SpeciesSheet from "@/components/dex/SpeciesSheet";
import JoinCard from "@/components/share/JoinCard";
import ShareButton from "@/components/share/ShareButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Page, PageTitle } from "@/components/ui/page";
import Pick from "@/components/ui/pick";
import SectionHeading from "@/components/ui/section-heading";
import Segmented from "@/components/ui/segmented";
import type { ShareMoment } from "@/lib/share/moments";
import { useKept } from "@/hooks/useKept";
import { biteOf, buildGuide, COMMON_TOTAL, type Bite, type GuideEntry } from "@/lib/spiderDex/guide";
import { useMyCatches } from "@/lib/spiderDex/useCatches";
import { useSpeciesLibrary } from "@/lib/spiderDex/useSpeciesReference";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import { familyGroup } from "../../supabase/functions/_shared/family-names.ts";

type Show = "all" | "found" | "missing";
const GRID = "grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5";

/** Every species in one place: what it looks like and where it lives, with the player's own catches filled in. */
export default function FieldGuide() {
  const { user } = useAuth();
  const library = useSpeciesLibrary(), species = library.data;
  const mine = useMyCatches();
  const [show, setShow] = useKept<Show>("guide-show", "all");
  const [query, setQuery] = useKept("guide-query", "");
  const [family, setFamily] = useKept("guide-kind", "");
  const [bite, setBite] = useKept<Bite | "">("guide-bite", "");
  const [params, setParams] = useSearchParams();

  const guide = useMemo(() => buildGuide(species ?? [], mine.data ?? []), [species, mine.data]);
  // Named the way people say them. The Latin name is on each species' own page.
  const families = useMemo(() => [...new Set((species ?? []).map((s) => familyGroup(s.family)))].sort(), [species]);
  const q = query.trim().toLowerCase();
  const matches = (e: GuideEntry) => {
    const s = e.species, found = e.catches.length > 0;
    if ((show === "found" && !found) || (show === "missing" && found)) return false;
    if (family && (!s || familyGroup(s.family) !== family)) return false;
    if (bite && (!s || biteOf(s.danger) !== bite)) return false;
    return !q || `${e.name} ${s ? `${s.common_name} ${s.scientific_name} ${s.family} ${familyGroup(s.family)} ${s.habitat} ${s.us_range}` : ""} ${e.catches.map((c) => c.nickname).join(" ")}`.toLowerCase().includes(q);
  };
  const entries = guide.entries.filter(matches), others = guide.others.filter(matches);
  const open = params.get("species");
  const openSpecies = (slug: string) => { track("species_opened", { species: slug }); setParams({ species: slug }); };
  const active = open ? [...guide.entries, ...guide.others].find((e) => e.slug === open) ?? null : null;
  const failed = library.isError || mine.isError, loading = !failed && (library.isPending || (!!user && mine.isPending));
  const retry = () => Promise.all([library.isError && library.refetch(), mine.isError && mine.refetch()]);
  const rarer = guide.found - guide.commonFound, total = species?.length || 133;

  const share = useMemo((): ShareMoment | null => {
    const found = guide.entries.filter((e) => e.common && e.catches.length);
    return found.length ? { kind: "dex", found: guide.commonFound, total: COMMON_TOTAL, photos: found.map((e) => e.catches[0].image_url), latest: `${found[0].species!.scientific_name} (${found[0].name})` } : null;
  }, [guide]);

  return (
    <>
    <Page>
      <PageMeta title="Spider field guide: 133 spiders of North America" path="/species" description="Photos, habitats, ranges and field marks for 133 spiders of North America, from house spiders to black widows, and how to tell them apart." />
      <PageTitle title="Field guide">{total} spiders of North America: how to spot them and where to look.{user && " Catch one and your photo fills its spot."}</PageTitle>

      {user && !failed && (
        <div className="mb-8 rounded-2xl bg-card p-5 sm:flex sm:items-center sm:gap-10 sm:p-6">
          <div className={cn("min-w-0 flex-1", loading && "animate-pulse")}>
            <p className="flex items-baseline gap-2.5"><span className="font-score text-4xl font-bold leading-none">{loading ? "–" : guide.commonFound}<span className="text-2xl text-muted-foreground">/{COMMON_TOTAL}</span></span><span className="font-medium">common species found</span></p>
            <div className="mt-3.5 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={guide.commonFound} aria-valuemin={0} aria-valuemax={COMMON_TOTAL} aria-label="Common species found"><div className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(guide.commonFound / COMMON_TOTAL) * 100}%` }} /></div>
            <p className="mt-2.5 text-sm text-muted-foreground">{rarer > 0 ? `Plus ${rarer} rarer ${rarer === 1 ? "one" : "ones"}, out of ${total} in the guide.` : `The other ${total - COMMON_TOTAL} in the guide are rarer finds.`}</p>
          </div>
          <ShareButton moment={share} className="mt-4 w-full sm:mt-0 sm:w-auto" />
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
          <Pick value={family} onPick={setFamily} aria-label="Kind" className="flex-1 lg:w-48 lg:flex-none">
            <option value="">All kinds</option>
            {families.map((f) => <option key={f} value={f}>{f}</option>)}
          </Pick>
          <Pick value={bite} onPick={(b) => setBite(b as Bite | "")} aria-label="Bite" className="flex-1 lg:w-44 lg:flex-none">
            <option value="">Any bite</option><option value="harmless">Harmless</option><option value="mild">Mild bite</option><option value="dangerous">Dangerous bite</option>
          </Pick>
        </div>
      </div>

      {loading ? (
        <div className={GRID} role="status" aria-label="Loading the field guide">{Array.from({ length: 10 }, (_, i) => <div key={i} className="animate-pulse"><div className="aspect-square rounded-xl bg-card" /><div className="mt-2.5 h-4 w-3/4 rounded bg-card" /><div className="mt-1.5 h-4 w-1/2 rounded bg-card" /></div>)}</div>
      ) : failed ? (
        <LoadFailed what="The field guide" onRetry={retry} />
      ) : entries.length + others.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-input px-6 py-12 text-center">
          <p className="font-semibold">{show === "found" && !guide.found && !guide.others.length ? "You haven't caught one yet" : "Nothing matches"}</p>
          <p className="mt-1 text-muted-foreground">{show === "found" && !guide.found && !guide.others.length ? "Your finds will show up here." : "Try another name or fewer filters."}</p>
          <Button variant="outline" className="mt-5" onClick={() => { setQuery(""); setFamily(""); setBite(""); setShow("all"); }}>Show all of them</Button>
        </div>
      ) : (
        <>
          <div className={GRID}>{entries.map((e) => <GuideCard key={e.slug} entry={e} collecting={!!user} onOpen={() => openSpecies(e.slug)} />)}</div>
          {others.length > 0 && (
            <section className="mt-14" aria-labelledby="others-title">
              <SectionHeading id="others-title" title="Your other finds" hint="Not in the guide, or the photo only shows the family." />
              <div className={GRID}>{others.map((e) => <GuideCard key={e.slug} entry={e} collecting onOpen={() => openSpecies(e.slug)} />)}</div>
            </section>
          )}
        </>
      )}
      <SpeciesSheet entry={active} signedIn={!!user} onClose={() => setParams({}, { replace: true })} />
    </Page>
    <SiteFooter />
    </>
  );
}
