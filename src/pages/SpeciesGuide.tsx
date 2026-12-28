import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Search, ShieldAlert } from "lucide-react";
import { Page, PageTitle } from "@/components/ui/page";
import Segmented from "@/components/ui/segmented";
import { Input } from "@/components/ui/input";
import { useSpeciesLibrary, type SpeciesReference } from "@/lib/spiderDex/useSpeciesReference";

type DangerFilter = "all" | "harmless" | "caution" | "medical";

/** The reference data uses minimal, low, moderate, high and extreme. */
function dangerTier(danger: string): DangerFilter {
  const d = danger.toLowerCase();
  if (/extreme|high|medical|dangerous|significant/.test(d)) return "medical";
  if (/moderate|low|mild|minor|caution/.test(d)) return "caution";
  return "harmless";
}

export default function SpeciesGuide() {
  const { data: library, isLoading } = useSpeciesLibrary();
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<string>("all");
  const [danger, setDanger] = useState<DangerFilter>("all");

  const families = useMemo(() => {
    const set = new Set((library ?? []).map((s) => s.family));
    return Array.from(set).sort();
  }, [library]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (library ?? []).filter((s) => {
      if (family !== "all" && s.family !== family) return false;
      if (danger !== "all" && dangerTier(s.danger) !== danger) return false;
      if (q) {
        const hay = `${s.common_name} ${s.scientific_name} ${s.family} ${s.habitat} ${s.us_range}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [library, query, family, danger]);

  return (
    <Page>
      <Helmet>
        <title>Spider field guide | Spider League</title>
        <meta name="description" content="Photos, habitats, ranges and field marks for the spiders of North America." />
        <link rel="canonical" href={`${window.location.origin}/species`} />
      </Helmet>
      <PageTitle title="Field guide">Photos, field marks and where to look for {library?.length ?? "the common"} North American spiders.</PageTitle>

      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative lg:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" placeholder="Name, habitat or state" aria-label="Search species" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
        </div>
        <select value={family} onChange={(e) => setFamily(e.target.value)} aria-label="Family" className="h-11 rounded-lg border border-input bg-background px-3 text-base lg:text-sm">
          <option value="all">All families</option>
          {families.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <Segmented label="Bite" value={danger} onChange={setDanger} className="overflow-x-auto lg:ml-auto" options={[{ value: "all", label: "All" }, { value: "harmless", label: "Harmless" }, { value: "caution", label: "Mild bite" }, { value: "medical", label: "Dangerous" }]} />
      </div>

      {isLoading ? (
        <div className={GRID}>{Array.from({ length: 9 }, (_, i) => <div key={i} className="h-80 animate-pulse rounded-xl bg-card" />)}</div>
      ) : visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-input p-8 text-center text-muted-foreground">Nothing matches. Try fewer filters.</p>
      ) : (
        <div className={GRID}>{visible.map((s) => <SpeciesCard key={s.slug} species={s} />)}</div>
      )}
    </Page>
  );
}

const GRID = "grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3";

function SpeciesCard({ species: s }: { species: SpeciesReference }) {
  const tier = dangerTier(s.danger);
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <article className="min-w-0">
      {s.image_url && !imageFailed ? (
        <img src={s.image_url} alt={s.common_name} loading="lazy" onError={() => setImageFailed(true)} className="aspect-[4/3] w-full rounded-xl object-cover" />
      ) : (
        <div className="grid aspect-[4/3] w-full place-items-center rounded-xl bg-card text-sm text-muted-foreground">No photo yet</div>
      )}
      <h2 className="mt-4 text-lg font-semibold leading-snug">{s.common_name}</h2>
      <p className="text-sm text-muted-foreground"><span className="italic">{s.scientific_name}</span>, {s.family}</p>
      {tier === "medical" && <p className="mt-2 flex items-start gap-2 text-sm font-medium text-destructive"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />Dangerous bite. Keep your distance and get medical care if bitten.</p>}
      <p className="mt-3 text-sm leading-relaxed">{s.diagnostic_features}</p>
      <dl className="mt-3 space-y-1 text-sm">
        {[["Look in", s.habitat], ["Range", s.us_range], ["Body", `${s.size_min_mm} to ${s.size_max_mm} mm`]].map(([k, v]) => <div key={k} className="grid grid-cols-[4rem_1fr] gap-2"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        {s.image_credit && <>Photo: {s.image_credit}. </>}
        {s.wikipedia_url && <a href={s.wikipedia_url} target="_blank" rel="noreferrer" className="underline hover:text-foreground">Read more on Wikipedia</a>}
      </p>
    </article>
  );
}
