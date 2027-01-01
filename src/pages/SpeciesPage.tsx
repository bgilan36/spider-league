import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Camera, ChevronRight, ShieldAlert } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import PageMeta from "@/components/PageMeta";
import LoadFailed from "@/components/LoadFailed";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";
import { SITE } from "@/lib/site";
import { catchDate } from "@/lib/dates";
import { biteOf, buildGuide } from "@/lib/spiderDex/guide";
import { speciesPhoto } from "@/lib/spiderDex/photo";
import { speciesPath, speciesSlug } from "@/lib/spiderDex/speciesUrl";
import { useLeagueCatches, useMyCatches } from "@/lib/spiderDex/useCatches";
import { useSpeciesLibrary, type SpeciesReference } from "@/lib/spiderDex/useSpeciesReference";
import { kindName } from "@/lib/species.js";
import NotFound from "@/pages/NotFound";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { familyGroup } from "../../supabase/functions/_shared/family-names.ts";

const inches = (mm: number) => (mm / 25.4).toFixed(mm < 12 ? 2 : 1);
const article = (name: string) => (/^[aeiou]/i.test(name) ? "an" : "a");
const H2 = "font-display text-2xl font-extrabold leading-tight";

function biteAnswer(s: SpeciesReference): string {
  const bite = biteOf(s.danger);
  if (bite === "dangerous") return "Yes. A bite can need medical care. Don't touch it, keep your distance, and get medical help if you're bitten.";
  if (bite === "mild") return "Not usually. It can bite if it's pressed or trapped, and the effect is usually mild.";
  return "No. It isn't considered dangerous to people.";
}

/** One species, at its own address: how to know it, where it lives, and the ones the league has found. */
export default function SpeciesPage() {
  const { slug = "" } = useParams();
  const { user } = useAuth();
  const { data: library, isPending, isError, refetch } = useSpeciesLibrary();
  const league = useLeagueCatches(), mine = useMyCatches();
  const [failed, setFailed] = useState<string | null>(null);

  const s = useMemo(() => library?.find((r) => speciesSlug(r.common_name) === slug || r.slug === slug), [library, slug]);
  const found = useMemo(() => (s && library && league.data ? buildGuide(library, league.data).entries.find((e) => e.slug === s.slug)?.catches ?? [] : []), [library, league.data, s]);
  const yours = useMemo(() => (s && library && mine.data ? buildGuide(library, mine.data).entries.find((e) => e.slug === s.slug)?.catches.length ?? 0 : 0), [library, mine.data, s]);
  const related = useMemo(() => (s ? (library ?? []).filter((r) => r.family === s.family && r.slug !== s.slug).slice(0, 6) : []), [library, s]);
  const months = useMemo(() => {
    const seen = [...new Set(found.filter((c) => c.created_at).map((c) => new Date(c.created_at!).getMonth()))].sort((a, b) => a - b);
    return seen.map((m) => new Date(2000, m, 1).toLocaleString("en-US", { month: "long" }));
  }, [found]);

  const photo = speciesPhoto(s?.image_url, 960);
  const data = useMemo(() => s && ({
    "@graph": [
      { "@type": "WebPage", url: `${SITE}${speciesPath(s.common_name)}`, name: s.common_name, isPartOf: { "@id": `${SITE}/#website` }, ...(photo ? { primaryImageOfPage: photo } : {}),
        about: { "@type": "Taxon", name: s.scientific_name, alternateName: s.common_name, parentTaxon: { "@type": "Taxon", name: s.family, taxonRank: "family" }, ...(s.wikipedia_url ? { sameAs: s.wikipedia_url } : {}) } },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Field guide", item: `${SITE}/species` }, { "@type": "ListItem", position: 2, name: s.common_name }] },
    ],
  }), [s, photo]);

  if (isPending) return <Page className="max-w-5xl"><div role="status" aria-label="Loading" className="mt-10 grid animate-pulse overflow-hidden rounded-2xl bg-card md:grid-cols-2"><div className="aspect-[4/3] bg-secondary/60" /><div className="min-h-80" /></div></Page>;
  if (isError) return <Page className="max-w-5xl"><LoadFailed what="This page" onRetry={refetch} /></Page>;
  if (!s) return <NotFound />;
  const name = kindName(s.common_name), group = familyGroup(s.family), bite = biteOf(s.danger), showPhoto = photo && failed !== photo;

  return (
    <>
      <Page className="max-w-5xl">
        <PageMeta title={`${name}: how to identify it, where it lives, and its bite`} path={speciesPath(s.common_name)} image={photo}
          description={`${name} (${s.scientific_name}). ${s.diagnostic_features}. Found in: ${s.habitat.toLowerCase()}. Range: ${s.us_range}.`.slice(0, 200)} data={data} />
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-muted-foreground"><Link to="/species" className="py-1 hover:text-foreground hover:underline">Field guide</Link><ChevronRight className="h-4 w-4" aria-hidden /><span aria-current="page">{name}</span></nav>

        <article>
          <header className="grid overflow-hidden rounded-2xl bg-card md:grid-cols-2">
            {showPhoto
              ? <figure className="relative"><img src={photo} alt={`${name}, ${s.scientific_name}`} onError={() => setFailed(photo)} className="aspect-[4/3] h-full w-full object-cover" /></figure>
              : <div className="hidden bg-secondary md:block" />}
            <div className="p-6 sm:p-8">
              <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{name}</h1>
              <p className="mt-1.5 text-lg italic text-muted-foreground">{s.scientific_name}</p>
              {bite === "dangerous" && <p className="mt-4 flex items-start gap-2 font-medium text-destructive"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />Keep your distance. Get medical care if you're bitten.</p>}
              <dl className="mt-5 space-y-2.5">
                {[["Look in", s.habitat], ["Range", s.us_range], ["Body", `${s.size_min_mm} to ${s.size_max_mm} mm (${inches(s.size_min_mm)} to ${inches(s.size_max_mm)} in)`], ["Family", `${group} (${s.family})`]].map(([k, v]) => <div key={k} className="grid grid-cols-[4.5rem_1fr] gap-3"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </div>
          </header>

          <div className="mt-10 grid gap-10 md:grid-cols-2">
            <section><h2 className={H2}>How to identify {article(name)} {name}</h2><p className="mt-3 leading-relaxed">{s.diagnostic_features}. The body is {s.size_min_mm} to {s.size_max_mm} mm long, not counting the legs.</p></section>
            <section><h2 className={H2}>Where it lives</h2><p className="mt-3 leading-relaxed">{s.habitat}. Range: {s.us_range}.</p></section>
            <section><h2 className={H2}>Is it dangerous?</h2><p className="mt-3 leading-relaxed">{biteAnswer(s)}</p></section>
            <section>
              <h2 className={H2}>Think you've seen one?</h2>
              <p className="mt-3 leading-relaxed">Photograph it from a safe distance and we'll tell you what it is.{yours > 0 && ` You've already caught ${yours}.`}</p>
              <Button asChild className="mt-4"><Link to={user ? "/upload" : "/identify"}><Camera /> Identify a spider</Link></Button>
            </section>
          </div>

          {found.length > 0 && (
            <section className="mt-14" aria-labelledby="league-title">
              <h2 id="league-title" className={H2}>Found by Spider League players</h2>
              <p className="mt-2 max-w-[65ch] text-muted-foreground">{found.length === 1 ? "One player photo" : `${found.length} player photos`} so far{months.length > 0 && months.length < 12 ? `, taken in ${months.length === 1 ? months[0] : `${months.slice(0, -1).join(", ")} and ${months[months.length - 1]}`}` : ""}. The strongest has {found[0].power_score} Power.</p>
              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {found.slice(0, 8).map((c) => (
                  <Link key={c.id} to={`/spiders/${c.id}`} className="group block min-w-0">
                    <SmallPhoto src={c.image_url} alt={`${name} photographed by a player`} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                    <span className="mt-2 block truncate text-sm font-semibold group-hover:underline">{c.nickname}</span>
                    {c.created_at && <span className="block text-sm text-muted-foreground">{catchDate(c.created_at)}</span>}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {related.length > 0 && (
            <section className="mt-14" aria-labelledby="related-title">
              <h2 id="related-title" className={H2}>More {group.charAt(0).toLowerCase() + group.slice(1)}</h2>
              <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
                {related.map((r) => <li key={r.slug} className="border-b border-border"><Link to={speciesPath(r.common_name)} className="flex min-h-12 items-center justify-between gap-3 py-2.5 hover:text-primary"><span className="min-w-0"><span className="font-medium">{kindName(r.common_name)}</span> <i className="text-sm text-muted-foreground">{r.scientific_name}</i></span><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>)}
              </ul>
            </section>
          )}

          <p className="mt-12 text-xs text-muted-foreground">{s.image_credit && showPhoto && <>Photo: {s.image_credit}. </>}{s.wikipedia_url && <a href={s.wikipedia_url} target="_blank" rel="noreferrer" className="underline hover:text-foreground">Read more on Wikipedia</a>}</p>
        </article>
      </Page>
      <SiteFooter />
    </>
  );
}
