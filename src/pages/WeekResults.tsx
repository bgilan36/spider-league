import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page, PageTitle } from "@/components/ui/page";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import BracketView from "@/components/week/BracketView";
import LiveBracketPreview from "@/components/week/LiveBracketPreview";
import ChampionReveal from "@/components/week/ChampionReveal";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import SiteFooter from "@/components/SiteFooter";
import { cupResult } from "@/lib/cupAward";
import ShareButton from "@/components/share/ShareButton";
import { championMoment } from "@/lib/share/champion";
import { logEvent, weekLabel, type Bracket, type GameWeek, type Match } from "@/lib/tournament";
import JoinCard from "@/components/share/JoinCard";
import { withIdentified } from "@/lib/identified";

const db = supabase as any;

/** Each Cup gets its own page state, so one week's winner can never flash on another. */
export default function WeekResults() {
  const { weekId = "" } = useParams();
  return <Results key={weekId} weekId={weekId} />;
}

function Results({ weekId }: { weekId: string }) {
  useSearchParams();
  const { user, isDemo } = useAuth();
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
      const ids = visible.map((b) => b.id);
      const { data: ms } = ids.length ? await db.from("matches").select("*").in("bracket_id", ids) : { data: [] };
      const shown = await withIdentified(db, visible, (ms ?? []) as Match[]);
      if (stale) return;
      setBrackets(shown.brackets);
      setMatches(shown.matches);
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

  const champ = (b?: Bracket) => b?.participants.find((p) => p.id === b.champion_participant_id);
  const label = weekLabel(week);
  const gChamp = useMemo(() => champ(global), [global]);
  const result = useMemo(() => cupResult(week, global), [week, global]);
  const moment = useMemo(() => championMoment(week, gChamp, result, user?.id), [week, gChamp, result, user?.id]);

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
    <>
    <Page className="max-w-5xl">
      <Helmet><title>{`Spider Cup, ${label} | Spider League`}</title></Helmet>
      <PageTitle title="Spider Cup" action={finished.global ? <ShareButton moment={moment} /> : undefined}>{label}</PageTitle>
      {!global ? (
        <div className="rounded-2xl bg-card p-8 text-center sm:p-12">
          <h2 className="text-xl font-semibold">There was no Cup this week</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">It takes at least two real spiders to run one, and not enough were entered.</p>
          <Button asChild className="mt-6"><Link to="/upload"><Camera />Upload a spider for this week</Link></Button>
        </div>
      ) : (
        <div className="space-y-10">
          {finished.global && gChamp && <ChampionReveal champion={gChamp} result={result} title={`Winner, ${label.replace(/^W/, "w")}`} recap={global.final_recap} share={moment} />}
          <BracketView key={global.id} bracket={global} result={result} matches={mFor(global)} week={week} myUserId={user?.id} onFinished={onGlobalFinished} />
          {finished.global && <JoinCard title="Think you can find a better one?" />}
        </div>
      )}
    </Page>
    <SiteFooter />
    </>
  );
}
