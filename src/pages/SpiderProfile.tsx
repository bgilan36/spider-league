import * as React from "react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import LoadFailed from "@/components/LoadFailed";
import PageMeta from "@/components/PageMeta";
import SiteFooter from "@/components/SiteFooter";
import JoinCard from "@/components/share/JoinCard";
import ShareButton from "@/components/share/ShareButton";
import { Loader2 } from "lucide-react";
import { CupCrown, CupTitle, CupWordmark } from "@/components/brand/CupAward";
import { trophyResult, type CupResult } from "@/lib/cupAward";
import { isCurrentCard } from "@/lib/share/store";
import { inSentence } from "@/lib/share/moments";
import { catchDate } from "@/lib/dates";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Page, StatusPage } from "@/components/ui/page";
import SectionHeading from "@/components/ui/section-heading";
import { useAuth } from "@/auth/AuthProvider";
import { splitSpecies } from "@/lib/species.js";
import { cn } from "@/lib/utils";
import SparButton from "@/components/spar/SparButton";
import SmallPhoto from "@/components/visual/SmallPhoto";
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

async function loadSpider(spiderId: string) {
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
  // The spider has to load. The rest is extra, and is left out if it doesn't.
  if (spiderRes.error) throw spiderRes.error;

  const byBracket = new Map<string, any>();
  for (const m of matchRes.data ?? []) {
    const b = m.brackets;
    const cur = byBracket.get(b.id) ?? { b, maxRound: 0, wins: 0, losses: 0 };
    cur.maxRound = Math.max(cur.maxRound, m.round_number);
    if (m.winner_id) { if (m.winner_id === spiderId) cur.wins += 1; else cur.losses += 1; }
    byBracket.set(b.id, cur);
  }
  const tournaments = [...byBracket.values()].map(({ b, maxRound, wins, losses }) => {
    const labels = roundLabels(b.size);
    const isChamp = b.champion_participant_id === spiderId;
    return {
      id: b.id,
      weekId: b.week_id,
      type: b.type,
      label: weekLabel(b.game_weeks),
      where: b.type === "global" ? "Spider Cup" : b.private_leagues?.name ?? "Pod",
      result: isChamp ? "Winner" : `Out in the ${(labels[maxRound - 1] ?? `Round ${maxRound}`).replace(/^Final$/, "final")}`,
      isChamp, wins, losses,
      to: `/cup/${b.week_id}`,
    };
  }).sort((x, y) => y.weekId.localeCompare(x.weekId));
  return { spider: spiderRes.data as any | null, trophies: (trophyRes.data ?? []) as any[], tournaments, battles: (battleRes.data ?? []) as any[], skirmishes: ((skirmishRes.data ?? []) as any[]).filter((sk) => sk.rewards?.status !== "live") };
}

/** Is this one in the Cup that's open now? Only asked about recent catches, which are the ones that can be. */
function useInCup(spider: { id: string; created_at: string } | null | undefined) {
  const recent = !!spider && Date.now() - new Date(spider.created_at).getTime() < 8 * 86_400_000;
  const { data } = useQuery({
    enabled: recent, queryKey: ["live-global-bracket", undefined], retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("weekly-tournament", { body: { action: "preview_bracket" } });
      if (error || data?.error) throw new Error("Couldn't load the bracket");
      return data as { week: { id: string } | null; participants: { spider_id: string | null }[]; closed?: boolean };
    },
  });
  return recent && data?.week && !data.closed && data.participants.some((p) => p.spider_id === spider!.id) ? data.week.id : null;
}

function Skeleton() {
  const bar = (c: string) => <div className={cn("animate-pulse rounded bg-card", c)} />;
  return (
    <Page className="max-w-5xl">
      <div role="status" aria-label="Loading this spider" className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="aspect-square animate-pulse rounded-2xl bg-card" />
        <div className="space-y-4">{bar("h-6 w-24")}{bar("h-10 w-56")}{bar("h-6 w-44")}{bar("h-12 w-full sm:w-52")}<div className="!mt-10 space-y-4">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i}>{bar("h-4 w-full")}</div>)}</div></div>
      </div>
    </Page>
  );
}

export default function SpiderProfile() {
  const { spiderId = "" } = useParams();
  const { user, loading: authLoading } = useAuth();
  const client = useQueryClient();
  const key = ["spider", spiderId, user?.id ?? null];
  const { data, isPending, isError, refetch } = useQuery({ enabled: !!spiderId && !authLoading, queryKey: key, queryFn: () => loadSpider(spiderId) });
  const cupNow = useInCup(data?.spider);

  if (isPending) return <Skeleton />;
  if (isError) return <Page className="max-w-5xl"><LoadFailed what="This spider" onRetry={refetch} /></Page>;
  const { spider, trophies, tournaments, battles, skirmishes } = data;
  if (!spider) return <StatusPage title="That spider isn't here" action={<Button asChild variant="outline"><Link to="/">Go to Spider League</Link></Button>}>Its player may have removed it, or the link may be old.</StatusPage>;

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
    ["Caught on", spider.created_at ? new Date(spider.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null],
    ["Where", spider.location_name],
    // Players can only see their own sparring, so for anyone else's spider this would be a guess.
    ["Record", mine && totalMatches ? `${totalWins} won, ${losses} lost` : null],
  ];

  // On your own spider, everything it has done. On someone else's, only what your spiders did against it, since that's all you can see.
  const matches = [
    ...skirmishes.map((sk) => ({ id: sk.id, at: sk.created_at as string, other: sk.player_spider_id === spiderId ? sk.opponent_spider_snapshot : sk.player_spider_snapshot, won: (sk.winner_spider_id === spiderId) === mine, tied: false })),
    ...(mine ? battles : []).map((b) => {
      const isA = b.team_a?.spider?.id === spiderId;
      return { id: b.id, at: b.created_at as string, other: isA ? b.team_b?.spider : b.team_a?.spider, won: b.winner === (isA ? "A" : "B"), tied: b.winner === "TIE" };
    }),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);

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
          <p className="mt-1.5 text-lg leading-snug text-muted-foreground">{name.common}{name.scientific && <span className="block text-base italic">{name.scientific}</span>}</p>
          {(name.level === "genus" || (name.level === "family" && !mine)) && <p className="mt-1 text-sm text-muted-foreground">The photo shows the {name.level}. Telling the exact species apart would take a closer look.</p>}
          {(name.level === "family" || /^unverified|^unidentified/i.test(spider.species)) && mine && !isStarterSpider(spider) && <Reidentify level={name.level} spiderId={spider.id} onDone={(row) => client.setQueryData<typeof data>(key, (old) => old && { ...old, spider: { ...old.spider, ...row } })} />}
          {titles.length > 0 && (
            <div className="mt-6">
              <CupWordmark result={titles[0]} width={232} />
              <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">{titles.map((r) => <li key={r!.cupId}><Link to={`/week/${r!.cupId}`} className="block py-1 hover:underline"><CupTitle result={r} short className="text-base" /></Link></li>)}</ul>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 empty:hidden sm:flex-row sm:flex-wrap">
            {!mine && <SparButton spider={spider} demoOwner={spider.owner?.is_demo} size="lg" onDone={() => { void refetch(); }} />}
            {!isStarterSpider(spider) && !spider.owner?.is_demo && <ShareButton size="lg" moment={{ kind: "spider", spider, mine, wins: totalWins, titles: titles as CupResult[], titleWeek: titles[0] ? cupWeekLabel(titles[0].week) : undefined }} />}
          </div>

          <div className="mt-7 border-t border-border pt-6">
            <div className="mb-5 flex items-end justify-between">
              <h2 className="text-lg font-semibold">Attributes</h2>
              <PowerLabel value={spider.power_score} size="lg" />
            </div>
            <div className="space-y-3.5">{STAT_FIELDS.map(({ stat, field }) => <StatBar key={stat} stat={stat} value={spider[field] ?? 0} gain={gains[field] ?? 0} roomy={Object.keys(gains).length > 0} />)}</div>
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
          {!tournaments.length && !cupNow ? <p className="text-muted-foreground">Hasn't been in a Cup yet.</p> : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {cupNow && <li><Link to={`/week/${cupNow}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 hover:bg-accent"><span className="font-medium">This Sunday</span><span className="shrink-0 text-sm font-medium text-primary">Entered</span></Link></li>}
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
        {(mine || matches.length > 0) && (
          <section aria-labelledby="matches-title">
            <SectionHeading id="matches-title" title={mine ? "Sparring and battles" : `Your spiders against ${spider.nickname}`} action={canSpar ? <SparButton spider={spider} size="sm" /> : undefined} />
            {!matches.length ? <p className="text-muted-foreground">{canSpar ? "No matches yet. Win one and its attributes go up." : "No matches yet."}</p> : (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {matches.map((m) => (
                  <li key={m.id} className="flex min-h-14 items-center gap-3 px-4 py-2.5">
                    {m.other?.image_url ? <SmallPhoto src={m.other.image_url} alt="" loading="lazy" className="h-9 w-9 rounded-md object-cover" /> : <span className="h-9 w-9 rounded-md bg-secondary" />}
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{mine && "Against "}{m.other?.nickname || "another spider"}</span><span className="block text-sm text-muted-foreground">{catchDate(m.at)}</span></span>
                    <span className={cn("shrink-0 text-sm font-medium", m.won ? "text-success" : "text-muted-foreground")}>{m.won ? "Won" : m.tied ? "Tied" : "Lost"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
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
