import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Camera, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page, PageTitle } from "@/components/ui/page";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import BracketView from "@/components/week/BracketView";
import LiveBracketPreview from "@/components/week/LiveBracketPreview";
import ChampionReveal from "@/components/week/ChampionReveal";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import { cupResult } from "@/lib/cupAward";
import { ensureCupCard } from "@/lib/cupShareImage";
import { cupShareUrl, logEvent, weekLabel, type Bracket, type GameWeek, type Match } from "@/lib/tournament";

const db = supabase as any;

/** Each Cup gets its own page state, so one week's winner can never flash on another. */
export default function WeekResults() {
  const { weekId = "" } = useParams();
  return <Results key={weekId} weekId={weekId} />;
}

function Results({ weekId }: { weekId: string }) {
  useSearchParams();
  const { user, isDemo } = useAuth();
  const { toast } = useToast();
  const [week, setWeek] = useState<GameWeek | null>(null);
  const [brackets, setBrackets] = useState<Bracket[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [finished, setFinished] = useState<Record<string, boolean>>({});
  const viewedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let stale = false;
    (async () => {
      setLoading(true);
      const { data: w, error: wErr } = await db.from("game_weeks").select("*").eq("id", weekId).maybeSingle();
      if (stale) return;
      setWeek(w);
      const { data: bs, error: bErr } = await db.from("brackets").select("*").eq("week_id", weekId);
      if (stale) return;
      setFailed(!!(wErr || bErr));
      const all = (bs ?? []) as Bracket[];
      const visible = all.filter((b) => b.type === "global");
      setBrackets(visible);
      const ids = visible.map((b) => b.id);
      if (ids.length) {
        const { data: ms } = await db.from("matches").select("*").in("bracket_id", ids);
        if (stale) return;
        setMatches(ms ?? []);
      }
      setLoading(false);
      const openKey = `${weekId}:open`;
      if (!viewedRef.current.has(openKey)) {
        viewedRef.current.add(openKey);
        logEvent("results_viewed", { reached_champion: false }, weekId);
        window.__lovableEvents?.track?.("project.results_viewed", {
          surface: "week_results",
          reached_champion: false,
          account_type: !user ? "anonymous" : isDemo ? "demo" : "real",
          week_type: w?.is_test ? "test" : "real",
        });
      }
      if (user && w) await db.from("result_views").upsert({ user_id: user.id, week_id: weekId }, { onConflict: "user_id,week_id", ignoreDuplicates: true });
    })();
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekId, user?.id]);

  const global = brackets.find((b) => b.type === "global");
  const mFor = useCallback((b?: Bracket) => (b ? matches.filter((m) => m.bracket_id === b.id) : []), [matches]);

  const onGlobalFinished = useCallback(async () => {
    setFinished((f) => ({ ...f, global: true }));
    const champKey = `${weekId}:champion`;
    if (!viewedRef.current.has(champKey)) {
      viewedRef.current.add(champKey);
      logEvent("results_viewed", { reached_champion: true }, weekId);
      window.__lovableEvents?.track?.("project.results_viewed", {
        surface: "week_results",
        reached_champion: true,
        account_type: !user ? "anonymous" : isDemo ? "demo" : "real",
        week_type: week?.is_test ? "test" : "real",
      });
    }
    if (user) await db.from("result_views").upsert({ user_id: user.id, week_id: weekId, reached_champion: true, updated_at: new Date().toISOString() }, { onConflict: "user_id,week_id" });
  }, [user, isDemo, week?.is_test, weekId]);

  const share = async () => {
    const url = cupShareUrl(weekId);
    logEvent("share_clicked", { surface: "results" }, weekId);
    if (user && gChamp && result) await ensureCupCard(weekId, { result, name: gChamp.name, species: gChamp.species, imageUrl: gChamp.image_url, owner: gChamp.owner_name });
    const text = `The ${weekLabel(week)} Spider Cup champion has been crowned 🕷️`;
    try {
      if (navigator.share) await navigator.share({ title: "Spider League Spider Cup", text, url });
      else { await navigator.clipboard.writeText(url); toast({ title: "Link copied" }); }
    } catch { /* cancelled */ }
  };

  const champ = (b?: Bracket) => b?.participants.find((p) => p.id === b.champion_participant_id);
  const label = weekLabel(week);
  const gChamp = useMemo(() => champ(global), [global]);
  const result = useMemo(() => cupResult(week, global), [week, global]);

  if (loading) return <div className="min-h-[60vh] grid place-items-center"><SpiderLogoLoader /></div>;

  if (failed) {
    return (
      <Page className="max-w-xl py-20 text-center sm:py-28">
        <h1 className="font-display text-3xl font-extrabold">The results didn't load</h1>
        <p className="mt-3 text-muted-foreground">Check your connection, then try again.</p>
        <Button className="mt-6" onClick={() => window.location.reload()}>Try again</Button>
      </Page>
    );
  }

  if (week?.status === "open") {
    return (
      <Page className="max-w-5xl">
        <Helmet><title>{`Spider Cup, ${label} | Spider League`}</title></Helmet>
        <PageTitle title="Spider Cup">{label}. Entries lock Sunday at 5 pm Pacific.</PageTitle>
        <LiveBracketPreview weekId={weekId} myUserId={user?.id} />
      </Page>
    );
  }

  if (!week || week.status !== "published") {
    return (
      <Page className="max-w-xl py-20 text-center sm:py-28">
        <h1 className="font-display text-3xl font-extrabold">Results aren't out yet</h1>
        <p className="mt-3 text-muted-foreground">They come out shortly after 5 pm Pacific on Sunday.</p>
        <Button asChild className="mt-6"><Link to="/">Back to this week</Link></Button>
      </Page>
    );
  }

  return (
    <Page className="max-w-5xl">
      <Helmet><title>{`Spider Cup, ${label} | Spider League`}</title></Helmet>
      <PageTitle title="Spider Cup" action={global ? <Button variant="outline" onClick={share}><Share2 />Share</Button> : undefined}>{label}</PageTitle>
      {!global ? (
        <div className="rounded-2xl bg-card p-8 text-center sm:p-12">
          <h2 className="text-xl font-semibold">There was no Cup this week</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">It takes at least two real spiders to run one, and not enough were entered.</p>
          <Button asChild className="mt-6"><Link to="/upload"><Camera />Upload a spider for this week</Link></Button>
        </div>
      ) : (
        <div className="space-y-10">
          {finished.global && gChamp && <ChampionReveal champion={gChamp} result={result} title={`Winner, ${label.replace(/^W/, "w")}`} recap={global.final_recap} onShare={share} />}
          <BracketView key={global.id} bracket={global} result={result} matches={mFor(global)} myUserId={user?.id} onFinished={onGlobalFinished} />
        </div>
      )}
    </Page>
  );
}
