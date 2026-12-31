import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PageMeta from "@/components/PageMeta";
import SiteFooter from "@/components/SiteFooter";
import JoinCard from "@/components/share/JoinCard";
import ShareButton from "@/components/share/ShareButton";
import { Loader2 } from "lucide-react";
import { CupCrown, CupTitle, CupWordmark } from "@/components/brand/CupAward";
import { trophyResult, type CupResult } from "@/lib/cupAward";
import { isCurrentCard } from "@/lib/share/store";
import { inSentence } from "@/lib/share/moments";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";
import SectionHeading from "@/components/ui/section-heading";
import { useAuth } from "@/auth/AuthProvider";
import { splitSpecies } from "@/lib/species.js";
import { cn } from "@/lib/utils";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import SparButton from "@/components/spar/SparButton";
import SpiderPhoto from "@/components/visual/SpiderPhoto";
import RarityBadge from "@/components/visual/RarityBadge";
import StatBar, { type StatKey } from "@/components/visual/StatBar";
import PowerLabel from "@/components/visual/PowerLabel";
import { WaitingFacts } from "@/components/upload/GuessWhileWaiting";
import { NO_IDEA } from "@/components/upload/guesses";
import { cupWeekLabel, isStarterSpider, roundLabels, weekLabel } from "@/lib/tournament";

const db = supabase as any;

const STAT_FIELDS: Array<{ stat: StatKey; field: string }> = [
  { stat: "hp", field: "hit_points" },
  { stat: "damage", field: "damage" },
  { stat: "speed", field: "speed" },
  { stat: "defense", field: "defense" },
  { stat: "venom", field: "venom" },
  { stat: "webcraft", field: "webcraft" },
];

export default function SpiderProfile() {
  const { spiderId = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [spider, setSpider] = useState<any | null>(null);
  const [trophies, setTrophies] = useState<any[]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [battles, setBattles] = useState<any[]>([]);
  const [skirmishes, setSkirmishes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const shown = useRef<string | null>(null);
  const [matchesPlayed, setMatchesPlayed] = useState(0);

  useEffect(() => {
    if (!spiderId) return;
    let stale = false;
    (async () => {
      // After a spar the page refreshes in place, so it doesn't flash back to the loader.
      if (shown.current !== spiderId) setLoading(true);
      const [spiderRes, trophyRes, matchRes, battleRes, skirmishRes] = await Promise.all([
        db.from("spiders").select("*, owner:profiles!spiders_owner_id_fkey(id, display_name, avatar_url, is_demo)").eq("id", spiderId).maybeSingle(),
        db.from("trophies").select("id, kind, week_id, spider_id, user_id, created_at, game_weeks(id, status, published_at, is_test, no_cup_reason, champion_spider_id, starts_at, display_name)").eq("spider_id", spiderId).order("created_at", { ascending: false }),
        db.from("matches")
          .select("id, round_number, winner_id, spider_a_id, spider_b_id, is_upset, brackets!inner(id, type, size, champion_participant_id, week_id, pod_id, game_weeks!inner(starts_at, display_name, status, is_test), private_leagues(name))")
          .or(`spider_a_id.eq.${spiderId},spider_b_id.eq.${spiderId}`)
          .eq("brackets.game_weeks.status", "published")
          .eq("brackets.game_weeks.is_test", false),
        db.from("battles")
          .select("id, created_at, type, mode, winner, team_a, team_b")
          .or(`team_a->spider->>id.eq.${spiderId},team_b->spider->>id.eq.${spiderId}`)
          .not("winner", "is", null)
          .order("created_at", { ascending: false })
          .limit(20),
        db.from("spider_skirmishes")
          .select("id, created_at, idempotency_key, rewards, player_spider_id, opponent_spider_id, winner_spider_id, player_spider_snapshot, opponent_spider_snapshot")
          .or(`player_spider_id.eq.${spiderId},opponent_spider_id.eq.${spiderId}`)
          .order("created_at", { ascending: false })
          .limit(60),
      ]);

      if (stale) return;
      shown.current = spiderId;
      setSpider(spiderRes.data ?? null);
      setTrophies(trophyRes.data ?? []);
      setBattles(battleRes.data ?? []);
      setSkirmishes((skirmishRes.data ?? []).filter((sk: any) => sk.rewards?.status !== "live"));

      const byBracket = new Map<string, any>();
      for (const m of matchRes.data ?? []) {
        const b = m.brackets;
        const cur = byBracket.get(b.id) ?? { b, maxRound: 0, wins: 0, losses: 0 };
        cur.maxRound = Math.max(cur.maxRound, m.round_number);
        if (m.winner_id) {
          if (m.winner_id === spiderId) cur.wins += 1;
          else cur.losses += 1;
        }
        byBracket.set(b.id, cur);
      }
      const tourneyRows = [...byBracket.values()].map(({ b, maxRound, wins, losses }) => {
        const labels = roundLabels(b.size);
        const isChamp = b.champion_participant_id === spiderId;
        return {
          id: b.id,
          weekId: b.week_id,
          podId: b.pod_id,
          type: b.type,
          label: weekLabel(b.game_weeks),
          where: b.type === "global" ? "Spider Cup" : b.private_leagues?.name ?? "Pod",
          result: isChamp ? "Winner" : `Out in the ${(labels[maxRound - 1] ?? `Round ${maxRound}`).replace(/^Final$/, "final")}`,
          isChamp,
          wins,
          losses,
          to: b.type === "pod" && b.pod_id ? `/pods/${b.pod_id}/week/${b.week_id}` : `/cup/${b.week_id}`,
        };
      }).sort((a, b) => b.weekId.localeCompare(a.weekId));
      setTournaments(tourneyRows);
      setLoading(false);
    })();
    return () => { stale = true; };
  }, [spiderId, matchesPlayed]);

  if (loading) return <div className="min-h-[60vh] grid place-items-center"><SpiderLogoLoader /></div>;

  if (!spider) {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-extrabold">That spider isn't here</h1>
        <p className="text-muted-foreground">It may have been removed.</p>
        <Button variant="outline" onClick={() => navigate(-1)}>Go back</Button>
      </div>
    );
  }

  // Cups this spider officially won. The gold crown follows this list and nothing else.
  const titles = trophies.map((t) => trophyResult(t, t.game_weeks)).filter(Boolean);

  const totalWins = tournaments.reduce((s, t) => s + t.wins, 0)
    + battles.filter((b) => (b.team_a?.spider?.id === spiderId ? b.winner === "A" : b.winner === "B")).length
    + skirmishes.filter((sk) => sk.winner_spider_id === spiderId).length;
  const totalMatches = tournaments.reduce((s, t) => s + t.wins + t.losses, 0) + battles.length + skirmishes.length;

  const sparred = skirmishes.filter((sk) => sk.player_spider_id === spiderId && String(sk.idempotency_key ?? "").startsWith("spar:"));
  const gains = sparred.reduce((acc: Record<string, number>, sk) => {
    for (const [k, v] of Object.entries((sk.rewards?.gains ?? {}) as Record<string, number>)) acc[k] = (acc[k] ?? 0) + Number(v || 0);
    return acc;
  }, {});
  const name = splitSpecies(spider.species);
  const canSpar = user?.id === spider.owner_id && spider.is_approved && !isStarterSpider(spider);
  const losses = Math.max(0, totalMatches - totalWins);
  const mine = user?.id === spider.owner_id;
  const facts: [string, React.ReactNode][] = [
    ["Caught by", spider.owner ? <Link to={`/collection/${spider.owner.id}`} className="hover:underline">{spider.owner.display_name || "A player"}</Link> : null],
    ["Caught on", spider.created_at ? format(new Date(spider.created_at), "MMMM d, yyyy") : null],
    ["Where", spider.location_name],
    ["Record", totalMatches ? `${totalWins} won, ${losses} lost` : null],
  ];

  return (
    <>
    <Page className="max-w-5xl">
      <PageMeta title={`${spider.nickname}, ${inSentence(name.common)}`} path={`/spiders/${spider.id}`} image={isCurrentCard(spider.share_image_url, spider.power_score) ? spider.share_image_url : spider.image_url}
        description={`${spider.power_score} Power on Spider League. Photograph a spider of your own and enter it in Sunday's Spider Cup.`} />

      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div>
          <SpiderPhoto src={spider.image_url} alt={`${spider.nickname}, ${name.common}`} rarity={spider.rarity} className="rounded-2xl" />
        </div>

        <div className="min-w-0">
          <RarityBadge rarity={spider.rarity} />
          <h1 className="font-display mt-3 break-words text-3xl font-extrabold leading-tight sm:text-4xl">{spider.nickname}</h1>
          <p className="mt-1.5 text-lg text-muted-foreground">{name.common}{name.scientific && <span className="ml-2 italic">{name.scientific}</span>}</p>
          {(name.level === "genus" || (name.level === "family" && !mine)) && <p className="mt-1 text-sm text-muted-foreground">The photo shows the {name.level}. Telling the exact species apart would take a closer look.</p>}
          {(name.level === "family" || /^unverified|^unidentified/i.test(spider.species)) && mine && !isStarterSpider(spider) && <Reidentify level={name.level} spiderId={spider.id} onDone={(row) => { setSpider((old: any) => ({ ...old, ...row })); }} />}
          {titles.length > 0 && (
            <div className="mt-6">
              <CupWordmark result={titles[0]} width={232} />
              <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">{titles.map((r) => <li key={r!.cupId}><Link to={`/week/${r!.cupId}`} className="block py-1 hover:underline"><CupTitle result={r} short className="text-base" /></Link></li>)}</ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            {!mine && <SparButton spider={spider} demoOwner={spider.owner?.is_demo} size="lg" label={user ? undefined : "Sign in to spar"} className="flex-1 sm:flex-none" onDone={() => setMatchesPlayed((n) => n + 1)} />}
            {!isStarterSpider(spider) && !spider.owner?.is_demo && <ShareButton size="lg" className={cn(mine && "flex-1 sm:flex-none")} moment={{ kind: "spider", spider, mine, wins: totalWins, titles: titles as CupResult[], titleWeek: titles[0] ? cupWeekLabel(titles[0].week) : undefined }} />}
          </div>

          <div className="mt-7 border-t border-border pt-6">
            <div className="mb-5 flex items-end justify-between">
              <h2 className="text-lg font-semibold">Attributes</h2>
              <PowerLabel value={spider.power_score} size="lg" />
            </div>
            <div className="space-y-3.5">{STAT_FIELDS.map(({ stat, field }) => <StatBar key={stat} stat={stat} value={spider[field] ?? 0} gain={gains[field] ?? 0} />)}</div>
            {Object.keys(gains).length > 0 && <p className="mt-4 text-sm text-muted-foreground"><span className="font-medium text-success">Green points</span> were earned by sparring.</p>}
          </div>

          <dl className="mt-7 divide-y divide-border border-y border-border">
            {facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-words text-right font-medium">{v}</dd></div>)}
          </dl>
        </div>
      </div>

      <div className="mt-12 empty:hidden"><JoinCard title={`Got a spider that could beat ${spider.nickname}?`} /></div>

      <div className="mt-14 grid gap-12 md:grid-cols-2">
        <section aria-labelledby="cups-title">
          <SectionHeading id="cups-title" title="Spider Cups" />
          {tournaments.length === 0 ? <p className="text-muted-foreground">Hasn't been in a Cup yet.</p> : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {tournaments.map((t) => {
                const title = titles.find((r) => r!.cupId === t.weekId && t.type === "global");
                return <li key={t.id}><Link to={t.to} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 hover:bg-accent">
                  <span className="min-w-0 truncate font-medium">{t.label}</span>
                  {title ? <span className="flex shrink-0 items-center gap-2 text-sm font-semibold text-champion">Cup champion<CupCrown result={title} width={30} /></span> : <span className={cn("shrink-0 text-sm", t.isChamp ? "font-semibold" : "text-muted-foreground")}>{t.result}</span>}
                </Link></li>;
              })}
            </ul>
          )}
        </section>
        <section aria-labelledby="matches-title">
          <SectionHeading id="matches-title" title="Sparring and battles" action={canSpar ? <SparButton spider={spider} /> : undefined} />
          {battles.length === 0 && skirmishes.length === 0 ? <p className="text-muted-foreground">{canSpar ? "No matches yet. Win one and its attributes go up." : "No matches yet."}</p> : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {[
                ...skirmishes.map((sk) => {
                  const opp = sk.player_spider_id === spiderId ? sk.opponent_spider_snapshot : sk.player_spider_snapshot;
                  return { id: sk.id, at: sk.created_at, opp, won: sk.winner_spider_id === spiderId, tied: false };
                }),
                ...battles.map((b) => {
                  const isA = b.team_a?.spider?.id === spiderId;
                  return { id: b.id, at: b.created_at, opp: isA ? b.team_b?.spider : b.team_a?.spider, won: b.winner === (isA ? "A" : "B"), tied: b.winner === "TIE" };
                }),
              ].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 12).map((m) => (
                <li key={m.id} className="flex min-h-14 items-center gap-3 px-4 py-2.5">
                  {m.opp?.image_url ? <img src={m.opp.image_url} alt="" loading="lazy" className="h-9 w-9 rounded-md object-cover" /> : <span className="h-9 w-9 rounded-md bg-secondary" />}
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{m.opp?.nickname || "Opponent"}</span><span className="block text-sm text-muted-foreground">{m.at ? format(new Date(m.at), "MMM d, yyyy") : ""}</span></span>
                  <span className={cn("shrink-0 text-sm font-medium", m.won ? "text-success" : "text-muted-foreground")}>{m.won ? "Won" : m.tied ? "Tied" : "Lost"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Page>
    <SiteFooter />
    </>
  );
}

/** For spiders saved while identification was down: try the photo again. */
function Reidentify({ spiderId, level, onDone }: { spiderId: string; level: string; onDone: (row: any) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setBusy(true); setError("");
    const { data, error } = await supabase.functions.invoke("spider-identify", { body: { reidentify_spider_id: spiderId } });
    setBusy(false);
    if (error || !data?.spider) {
      const details = await (error as any)?.context?.json?.().catch(() => null);
      setError(details?.error ?? "We couldn't identify it just now. Try again later.");
      return;
    }
    onDone(data.spider);
  };
  return (
    <div className="mt-4 rounded-xl bg-card p-4">
      {busy ? <div className="min-h-10 text-sm"><WaitingFacts facts={NO_IDEA.facts} /></div> : <p className="text-sm">{level === "family" ? "We only know the family so far. Another look might settle the species, and its attributes will be set to match." : "We couldn't name this one when it was uploaded. Trying again also sets its attributes to match the species."}</p>}
      <Button className="mt-3" size="sm" onClick={run} disabled={busy}>{busy && <Loader2 className="animate-spin" />}{busy ? "Looking closely…" : "Identify this spider"}</Button>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
