import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import LoadFailed from "@/components/LoadFailed";
import PlayerAvatar from "@/components/PlayerAvatar";
import SectionHeading from "@/components/ui/section-heading";
import Segmented from "@/components/ui/segmented";
import ShareButton from "@/components/share/ShareButton";
import { useAuth } from "@/auth/AuthProvider";
import { useKept } from "@/hooks/useKept";
import { supabase } from "@/integrations/supabase/client";
import { weekStartIso } from "@/lib/dates";
import type { ShareMoment } from "@/lib/share/moments";
import { splitSpecies } from "@/lib/species.js";
import { STARTER_IMAGE_PATTERN } from "@/lib/tournament";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { cn } from "@/lib/utils";

interface Row { id: string; rank: number; to: string; name: string; detail: string; image: string | null; score: number; mine: boolean; round: boolean; count: number; top: any }
const FEW = 5, MANY = 25;

/** The league's one leaderboard: top five, the next twenty on request, and your own place if you're further down. */
export default function LeaderboardPreview() {
  const { user, isDemo } = useAuth();
  const [who, setWho] = useKept<"players" | "spiders">("board-who", "players");
  const [when, setWhen] = useKept<"week" | "all">("board-when", "week");
  const [more, setMore] = useKept("board-more", false);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["leaderboard", who, when, user?.id], retry: 1,
    queryFn: async (): Promise<Row[]> => {
      if (who === "spiders") {
        let q = supabase.from("spiders").select("id, nickname, species, image_url, power_score, owner_id, profiles(display_name, is_demo)").eq("is_approved", true).not("image_url", "like", STARTER_IMAGE_PATTERN);
        if (when === "week") q = q.gte("created_at", weekStartIso());
        const { data, error } = await q.order("power_score", { ascending: false }).limit(MANY * 2);
        if (error) throw error;
        // Demo spiders stay off the league's board. Players can't read a demo profile at all, and admins see its flag.
        return (data ?? []).filter((s: any) => isDemo || (s.profiles && !s.profiles.is_demo)).slice(0, MANY).map((s: any, i) => ({ id: s.id, rank: i + 1, to: `/spiders/${s.id}`, name: s.nickname, detail: `${splitSpecies(s.species).common}, ${s.profiles?.display_name ?? "a player"}`, image: s.image_url, score: s.power_score, mine: s.owner_id === user?.id, round: false, count: 1, top: null }));
      }
      const { data, error } = await (supabase.rpc as any)(when === "week" ? "get_user_rankings_this_week" : "get_user_rankings_all_time");
      if (error) throw error;
      return ((data ?? []) as any[]).map((u, i) => {
        const n = u.spider_count ?? 0;
        return { id: u.user_id, rank: i + 1, to: `/collection/${u.user_id}`, name: u.display_name || "A player", detail: `${n} spider${n === 1 ? "" : "s"}`, image: u.avatar_url, score: u.ranking_score ?? u.total_power_score ?? 0, mine: u.user_id === user?.id, round: true, count: n, top: u.top_spider };
      });
    },
  });

  const rows = data ?? [], shown = rows.slice(0, more ? MANY : FEW);
  const me = who === "players" ? rows.find((r) => r.mine) : undefined;
  const share: ShareMoment | null = me ? { kind: "rank", rank: me.rank, score: me.score, spiders: me.count, top: me.top, period: when === "week" ? "this week's" : undefined } : null;

  const line = (r: Row) => (
    <li key={r.id}>
      <Link to={r.to} className={cn("flex min-h-[4.25rem] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent", r.mine && "bg-primary/10")}>
        <span className="font-score w-7 shrink-0 text-center text-lg font-bold text-muted-foreground">{r.rank}</span>
        {r.round ? <PlayerAvatar id={r.id} url={r.image} className="h-11 w-11" /> : <SmallPhoto src={r.image ?? ""} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg object-cover" />}
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.name}{r.mine && <span className="ml-2 text-sm font-normal text-primary">{r.round ? "You" : "Yours"}</span>}</span><span className="block truncate text-sm text-muted-foreground">{r.detail}</span></span>
        <span className="font-score text-xl font-bold">{r.score.toLocaleString("en-US")}</span>
      </Link>
    </li>
  );

  return (
    <section aria-labelledby="board-title">
      <SectionHeading id="board-title" title="Leaderboard" action={<ShareButton moment={share} size="sm" label="Share my rank" />} />
      <div className="mb-3 flex flex-wrap gap-2">
        <Segmented label="Show" value={who} onChange={(v) => { setWho(v); setMore(false); }} options={[{ value: "players", label: "Players" }, { value: "spiders", label: "Spiders" }]} className="flex-1 sm:flex-none" />
        <Segmented label="Period" value={when} onChange={(v) => { setWhen(v); setMore(false); }} options={[{ value: "week", label: "This week" }, { value: "all", label: "All time" }]} className="flex-1 sm:flex-none" />
      </div>
      <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {isPending ? Array.from({ length: FEW }, (_, i) => <li key={i} className="h-[4.25rem] animate-pulse" />)
          : isError ? <li><LoadFailed what="The leaderboard" onRetry={refetch} className="rounded-none bg-transparent" /></li>
          : !rows.length ? <li className="p-6 text-sm text-muted-foreground">{when === "week" ? "Nobody has caught a spider this week yet. Upload one to be first." : "Nobody is on the board yet. Upload a spider to be first."}</li>
          : <>{shown.map(line)}{me && !shown.includes(me) && line(me)}</>}
      </ol>
      {rows.length > FEW && <Button variant="ghost" className="mt-2 w-full" aria-expanded={more} onClick={() => setMore((v) => !v)}>{more ? "Show fewer" : `Show the top ${Math.min(MANY, rows.length)}`}</Button>}
    </section>
  );
}
