import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page, PageTitle } from "@/components/ui/page";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import BracketView from "@/components/week/BracketView";
import ChampionReveal from "@/components/week/ChampionReveal";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import { cupResult } from "@/lib/cupAward";
import { ensureCupCard } from "@/lib/cupShareImage";
import { cupShareUrl, logEvent, weekLabel, type Bracket, type GameWeek, type Match } from "@/lib/tournament";

const db = supabase as any;

/** Public, no-login Spider Cup page. Each Cup gets its own page state, so one week's winner can never flash on another. */
export default function PublicCup() {
  const { weekId = "" } = useParams();
  return <Cup key={weekId} weekId={weekId} />;
}

function Cup({ weekId }: { weekId: string }) {
  const { user, isDemo } = useAuth();
  const { toast } = useToast();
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
      if (stale) return;
      setWeek(w); setBracket(b); setMatches(ms ?? []); setFailed(!!(wErr || bErr));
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
  const result = cupResult(week, bracket);
  const share = async () => {
    logEvent("share_clicked", { surface: "cup" }, weekId);
    if (user && champ && result) await ensureCupCard(weekId, { result, name: champ.name, species: champ.species, imageUrl: champ.image_url, owner: champ.owner_name });
    const url = cupShareUrl(weekId);
    try {
      if (navigator.share) await navigator.share({ title: `Spider Cup, ${label}`, url });
      else { await navigator.clipboard.writeText(url); toast({ title: "Link copied" }); }
    } catch { /* cancelled */ }
  };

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
  if (!week || week.status !== "published" || !bracket || !champ) {
    // Published week with no Spider Cup at all — explain why.
    if (week?.status === "published" && week.is_test === false && !bracket) {
      const reason = week.no_cup_reason?.replaceAll("Global Cup", "Spider Cup") ?? "The Spider Cup needs at least two real spiders entered — not enough were entered this week.";
      return (
        <Page className="max-w-xl py-20 text-center">
          <Helmet><title>{`Spider Cup, ${label} | Spider League`}</title><meta name="description" content={reason} /></Helmet>
          <h1 className="font-display text-3xl font-extrabold">No Cup that week</h1>
          <p className="mt-3 text-muted-foreground">{reason}</p>
          <Button asChild size="lg" className="mt-6"><Link to={user ? "/upload" : "/"}>{user ? "Upload a spider" : "Join the league"}</Link></Button>
        </Page>
      );
    }
    return (
      <Page className="max-w-xl py-20 text-center">
        <h1 className="font-display text-3xl font-extrabold">Results aren't out yet</h1>
        <p className="mt-3 text-muted-foreground">They come out shortly after 5 pm Pacific on Sunday.</p>
        <Button asChild className="mt-6"><Link to="/">Go to Spider League</Link></Button>
      </Page>
    );
  }

  return (
    <Page className="max-w-5xl">
      <Helmet>
        <title>{`${champ.name} won the Spider Cup, ${label} | Spider League`}</title>
        <meta name="description" content={`${champ.name} won the Spider League Spider Cup for the ${label}.`} />
      </Helmet>
      <PageTitle title="Spider Cup" action={<Button variant="outline" onClick={share}><Share2 />Share</Button>}>{label}</PageTitle>
      <div className="space-y-12">
        <ChampionReveal champion={champ} result={result} title={`Winner, ${label.replace(/^W/, "w")}`} recap={bracket.final_recap} />
        {!user && (
          <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-card p-6 sm:flex-row sm:items-center sm:p-8">
            <div><h2 className="font-display text-xl font-bold">Think you can find a better one?</h2><p className="mt-1.5 text-muted-foreground">Photograph a real spider this week and it's in Sunday's Cup.</p></div>
            <Button asChild size="lg"><Link to="/">Join the league</Link></Button>
          </div>
        )}
        <BracketView bracket={bracket} result={result} matches={matches} myUserId={user?.id} playback={false} />
      </div>
    </Page>
  );
}
