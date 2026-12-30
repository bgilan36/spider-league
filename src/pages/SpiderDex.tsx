import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Page, PageTitle } from "@/components/ui/page";
import SectionHeading from "@/components/ui/section-heading";
import Segmented from "@/components/ui/segmented";
import { useAuth } from "@/auth/AuthProvider";
import { useSpeciesProgress } from "@/lib/spiderDex/useSpeciesProgress";
import ShareButton from "@/components/share/ShareButton";
import SpeciesCard from "@/components/dex/SpeciesCard";
import SpeciesDetailModal from "@/components/dex/SpeciesDetailModal";
import type { ShareMoment } from "@/lib/share/moments";
import type { DexEntry } from "@/lib/spiderDex/useSpeciesProgress";

type Filter = "all" | "caught" | "uncaught";

export default function SpiderDex() {
  const { user } = useAuth();
  const progress = useSpeciesProgress(user?.id ?? null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<DexEntry | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return progress.entries.filter((e) => {
      if (filter === "caught"   && !e.caught) return false;
      if (filter === "uncaught" &&  e.caught) return false;
      if (q) {
        const hay = `${e.commonName} ${e.species?.scientificName ?? ""} ${e.species?.family ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [progress.entries, filter, query]);

  const visibleWild = useMemo(() => {
    if (filter === "uncaught") return [];
    const q = query.trim().toLowerCase();
    return progress.wildEntries.filter((e) => {
      if (q && !e.commonName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [progress.wildEntries, filter, query]);

  // Newest find first: the picture leads with it, and the message names it.
  const share = useMemo((): ShareMoment | null => {
    const since = (e: DexEntry) => e.catches.reduce((t, c) => (c.created_at && c.created_at < t ? c.created_at : t), "9");
    const found = progress.entries.filter((e) => e.caught && e.bestSpider).sort((a, b) => since(b).localeCompare(since(a)));
    return found.length ? { kind: "dex", found: progress.caughtCount, total: progress.totalCanon, photos: found.map((e) => e.bestSpider!.image_url), latest: `${found[0].species?.scientificName ?? ""} (${found[0].commonName})` } : null;
  }, [progress]);

  const pct = progress.totalCanon > 0
    ? Math.round((progress.caughtCount / progress.totalCanon) * 100)
    : 0;

  return (
    <Page>
      <Helmet>
        <title>Dex | Spider League</title>
        <meta name="description" content="Every spider species you've caught, and the ones still to find." />
        <link rel="canonical" href={`${window.location.origin}/dex`} />
      </Helmet>
      <PageTitle title="Dex" action={<><ShareButton moment={share} /><Button asChild variant="outline"><Link to="/species">Field guide</Link></Button></>}>
        The common spiders of North America. Catch one to fill its spot.
      </PageTitle>

      <div className="mb-8 flex items-center gap-5 rounded-2xl bg-card p-5 sm:p-6">
        <p className="shrink-0"><span className="font-score text-4xl font-bold leading-none">{progress.caughtCount}</span><span className="font-score text-2xl font-semibold text-muted-foreground">/{progress.totalCanon}</span></p>
        <div className="min-w-0 flex-1">
          <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Species found"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
          <p className="mt-2 text-sm text-muted-foreground">{progress.totalCatches} spider{progress.totalCatches === 1 ? "" : "s"} caught, {progress.distinctEver} different kind{progress.distinctEver === 1 ? "" : "s"}</p>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented label="Show" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "caught", label: "Caught" }, { value: "uncaught", label: "Still to find" }]} />
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" placeholder="Search species" aria-label="Search species" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
        </div>
      </div>

      {progress.loading ? (
        <div className={GRID}>{Array.from({ length: 12 }, (_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-card" />)}</div>
      ) : visible.length === 0 && visibleWild.length === 0 ? (
        <p className="rounded-xl border border-dashed border-input p-8 text-center text-muted-foreground">Nothing matches. Try another name or show all.</p>
      ) : (
        <>
          <div className={GRID}>{visible.map((e) => <SpeciesCard key={e.slug} entry={e} onOpen={() => setActive(e)} />)}</div>
          {visibleWild.length > 0 && (
            <section className="mt-14" aria-labelledby="wild-title">
              <SectionHeading id="wild-title" title="Beyond the common list" hint="Your other finds." />
              <div className={GRID}>{visibleWild.map((e) => <SpeciesCard key={e.slug} entry={e} onOpen={() => setActive(e)} />)}</div>
            </section>
          )}
        </>
      )}
      <SpeciesDetailModal entry={active} open={!!active} onClose={() => setActive(null)} />
    </Page>
  );
}

const GRID = "grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-6";
