import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Page, PageTitle, StatusPage } from "@/components/ui/page";
import CreateAccountLink from "@/components/auth/CreateAccountLink";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import BracketView from "@/components/week/BracketView";
import ChampionReveal from "@/components/week/ChampionReveal";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import SiteFooter from "@/components/SiteFooter";
import { cupResult } from "@/lib/cupAward";
import PageMeta from "@/components/PageMeta";
import JoinCard from "@/components/share/JoinCard";
import ShareButton from "@/components/share/ShareButton";
import { championMoment } from "@/lib/share/champion";
import { cupCardPath, roundLabels, weekLabel, type Bracket, type GameWeek, type Match } from "@/lib/tournament";
import { withIdentified } from "@/lib/identified";

const db = supabase as any;

/** Public, no-login Spider Cup page. Each Cup gets its own page state, so one week's winner can never flash on another. */
export default function PublicCup() {
  const { weekId = "" } = useParams();
  return <Cup key={weekId} weekId={weekId} />;
}

function Cup({ weekId }: { weekId: string }) {
  const { user, isDemo } = useAuth();
  /** A shared match link opens straight on that match. */
  const matchCode = useSearchParams()[0].get("m");
  const [card, setCard] = useState<string | null>(null);
  const [week, setWeek] = useState<GameWeek | null>(null);
  const [bracket, setBracket] = useState<Bracket | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const viewedRef = useRef<string | null>(null);

  useEffect(() => {
    let stale = false;
    (async () => {
      const [{ data: w, error: wErr }, { data: b, error: bErr }] = await Promise.all([
        db.from("game_weeks").select("*").eq("id", weekId).maybeSingle(),
        db.from("brackets").select("*").eq("week_id", weekId).eq("type", "global").maybeSingle(),
      ]);
      const { data: ms } = b ? await db.from("matches").select("*").eq("bracket_id", b.id) : { data: [] };
      const shown = await withIdentified(db, (b ? [b] : []) as Bracket[], (ms ?? []) as Match[]);
      if (stale) return;
      setWeek(w); setBracket(shown.brackets[0] ?? null); setMatches(shown.matches); setFailed(!!(wErr || bErr));
      setLoading(false);
      if (w && b && viewedRef.current !== weekId) {
        viewedRef.current = weekId;
        window.__lovableEvents?.track?.("project.results_viewed", {
          surface: "public_cup",
          reached_champion: true,
          account_type: !user ? "anonymous" : isDemo ? "demo" : "real",
          week_type: w.is_test ? "test" : "real",
        });
      }
    })();
    return () => { stale = true; };
  }, [weekId]);

  const label = weekLabel(week);
  const champ = bracket?.participants.find((p) => p.id === bracket.champion_participant_id);
  const result = useMemo(() => cupResult(week, bracket), [week, bracket]);
  const moment = useMemo(() => championMoment(week, champ, result, user?.id), [week, champ, result, user?.id]);
  // Link previews use the champion's card once someone has shared this Cup, and the photo until then.
  useEffect(() => {
    if (!result) return;
    const path = cupCardPath(weekId);
    void supabase.storage.from("spiders").list("cup-cards", { search: path.split("/")[1] }).then(({ data }) => { if (data?.length) setCard(supabase.storage.from("spiders").getPublicUrl(path).data.publicUrl); });
  }, [result, weekId]);

  if (loading) return <div className="min-h-[60vh] grid place-items-center"><SpiderLogoLoader /></div>;
  if (failed) return <StatusPage title="The Cup didn't load" action={<Button onClick={() => window.location.reload()}>Try again</Button>}>Check your connection, then try again.</StatusPage>;
  if (!week) return <StatusPage title="There's no Cup here" action={<Button asChild><Link to="/">Go to Spider League</Link></Button>}>The link may be old or mistyped.</StatusPage>;
  if (week.status !== "published" || !bracket || !champ) {
    // A published week with no Cup at all: say why.
    if (week.status === "published" && week.is_test === false && !bracket) {
      const reason = week.no_cup_reason?.replaceAll("Global Cup", "Spider Cup") ?? "It takes at least two real spiders to run one, and not enough were entered.";
      return (
        <>
          <PageMeta title={`Spider Cup, ${label}`} description={reason} path={`/cup/${weekId}`} />
          <StatusPage title="There was no Cup that week" action={user ? <Button asChild><Link to="/upload">Upload a spider</Link></Button> : <CreateAccountLink />}>{reason}</StatusPage>
        </>
      );
    }
    return <StatusPage title="Results aren't out yet" action={<Button asChild><Link to="/">Go to Spider League</Link></Button>}>They come out shortly after 5 pm Pacific on Sunday.</StatusPage>;
  }

  const sharedMatch = matchCode ? matches.find((m) => m.id.startsWith(matchCode) && m.winner_id) : undefined;
  const shared = sharedMatch && (() => {
    const who = (id: string | null) => bracket.participants.find((p) => p.id === id), w = who(sharedMatch.winner_id), l = who(sharedMatch.winner_id === sharedMatch.spider_a_id ? sharedMatch.spider_b_id : sharedMatch.spider_a_id);
    const wins = (side: string) => sharedMatch.rounds.filter((r) => r.winner === side).length, s = [wins("a"), wins("b")];
    return w && l ? { winner: w.name, loser: l.name, image: w.image_url, score: `${Math.max(...s)}–${Math.min(...s)}`, stage: roundLabels(bracket.size)[sharedMatch.round_number - 1] } : null;
  })();

  return (
    <>
    <Page>
      <PageMeta title={shared ? `${shared.winner} beat ${shared.loser}, ${shared.score}` : `${champ.name} won the Spider Cup, ${label.replace(/^W/, "w")}`} path={`/cup/${weekId}${shared ? `?m=${matchCode}` : ""}`} image={(shared ? shared.image : card) ?? champ.image_url}
        description={shared ? `${shared.stage}, Spider Cup, ${label.replace(/^W/, "w")}. See every roll, and enter a spider of your own by Sunday.` : `See the full bracket and how every match was won, and enter a spider of your own by Sunday.`} />
      <PageTitle title="Spider Cup" action={<ShareButton moment={moment} />}>{label}</PageTitle>
      <div className="space-y-12">
        <ChampionReveal champion={champ} result={result} title={`Winner, ${label.replace(/^W/, "w")}`} recap={bracket.final_recap} />
        <JoinCard title="Think you can find a better one?" />
        <BracketView bracket={bracket} result={result} matches={matches} week={week} myUserId={user?.id} playback={false} openMatch={matchCode} />
      </div>
    </Page>
    <SiteFooter />
    </>
  );
}
