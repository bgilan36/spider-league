import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page, PageTitle, StatusPage } from "@/components/ui/page";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import BracketView from "@/components/week/BracketView";
import LiveBracketPreview from "@/components/week/LiveBracketPreview";
import ChampionReveal from "@/components/week/ChampionReveal";
import CupWaiting from "@/components/week/CupWaiting";
import SiteFooter from "@/components/SiteFooter";
import { lockWords } from "@/lib/cupTime";
import { cupResult } from "@/lib/cupAward";
import ShareButton from "@/components/share/ShareButton";
import { championMoment } from "@/lib/share/champion";
import { logEvent, weekLabel, type Bracket, type GameWeek, type Match } from "@/lib/tournament";
import JoinCard from "@/components/share/JoinCard";
import { useKept } from "@/hooks/useKept";
import { scrollToPageTop } from "@/lib/scrollToPageTop";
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
  const [finished, setFinished] = useState(false);
  // Coming back from a spider's page goes to the end, not through every round again.
  const [seen, setSeen] = useKept(`cup-seen:${weekId}`, false);
  const [returning] = useState(seen);
  const viewedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let stale = false;
    (async () => {
      setLoading(true);
      const [{ data: w, error: wErr }, { data: bs, error: bErr }] = await Promise.all([
        db.from("game_weeks").select("*").eq("id", weekId).maybeSingle(),
        db.from("brackets").select("*").eq("week_id", weekId).eq("type", "global"),
      ]);
      const visible = (bs ?? []) as Bracket[], ids = visible.map((b) => b.id);
      const { data: ms, error: mErr } = ids.length ? await db.from("matches").select("*").in("bracket_id", ids) : { data: [], error: null };
      if (stale) return;
      if (wErr || bErr || mErr) { setFailed(true); setLoading(false); return; }
      const shown = await withIdentified(db, visible, (ms ?? []) as Match[]);
      if (stale) return;
      setFailed(false);
      setWeek(w);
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
    setFinished(true); setSeen(true);
    // The winner appears at the top, wherever they'd scrolled to while watching.
    if (!returning) scrollToPageTop(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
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
  }, [user, isDemo, week?.is_test, weekId, returning, setSeen]);

  const champ = (b?: Bracket) => b?.participants.find((p) => p.id === b.champion_participant_id);
  const label = weekLabel(week);
  const gChamp = useMemo(() => champ(global), [global]);
  const result = useMemo(() => cupResult(week, global), [week, global]);
  const moment = useMemo(() => championMoment(week, gChamp, result, user?.id), [week, gChamp, result, user?.id]);

  if (loading) return <CupWaiting />;

  if (failed) return <StatusPage title="The Cup didn't load" action={<Button onClick={() => window.location.reload()}>Try again</Button>}>Check your connection, then try again.</StatusPage>;
  if (!week) return <StatusPage title="There's no Cup here" action={<Button asChild><Link to="/">See this week's Cup</Link></Button>}>The link may be old or mistyped.</StatusPage>;

  if (week.status === "open") {
    return (
      <>
        <Page>
          <Helmet><title>{`Spider Cup, ${label} | Spider League`}</title></Helmet>
          <PageTitle title="Spider Cup">{label}. Entries lock {lockWords(week.locks_at).when}.</PageTitle>
          <LiveBracketPreview weekId={weekId} myUserId={user?.id} />
        </Page>
        <SiteFooter />
      </>
    );
  }

  if (week.status !== "published") return <StatusPage title="Results aren't out yet" action={<Button asChild><Link to="/">Back to this week</Link></Button>}>They come out shortly after {lockWords(week.locks_at).time} on {lockWords(week.locks_at).day}.</StatusPage>;

  return (
    <>
    <Page>
      <Helmet><title>{`Spider Cup, ${label} | Spider League`}</title></Helmet>
      <PageTitle title="Spider Cup" action={finished ? <ShareButton moment={moment} /> : undefined}>{label}</PageTitle>
      {!global ? (
        <div className="rounded-2xl bg-card p-8 text-center sm:p-12">
          <h2 className="font-display text-xl font-bold">There was no Cup that week</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">It takes at least two real spiders to run one, and not enough were entered.</p>
          <Button asChild className="mt-6"><Link to="/upload"><Camera />Upload a spider</Link></Button>
        </div>
      ) : (
        <div className="space-y-10">
          {finished && gChamp && <ChampionReveal champion={gChamp} result={result} title={`Winner, ${label.replace(/^W/, "w")}`} recap={global.final_recap} share={moment} quiet={returning} />}
          <BracketView key={global.id} playback={!returning} bracket={global} result={result} matches={mFor(global)} week={week} myUserId={user?.id} onFinished={onGlobalFinished} />
          {finished && <JoinCard title="Think you can find a better one?" />}
        </div>
      )}
    </Page>
    <SiteFooter />
    </>
  );
}
