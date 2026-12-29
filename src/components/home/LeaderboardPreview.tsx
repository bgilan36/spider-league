import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/ui/section-heading";
import Segmented from "@/components/ui/segmented";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { splitSpecies } from "@/lib/species.js";
import { cn } from "@/lib/utils";

interface Row { id: string; to: string; name: string; detail: string; image: string | null; score: number; mine: boolean; round: boolean }

function weekStartIso() {
  const pt = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Los_Angeles" }));
  const start = new Date(pt);
  start.setDate(pt.getDate() - pt.getDay());
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
}

export default function LeaderboardPreview() {
  const { user } = useAuth();
  const [who, setWho] = useState<"players" | "spiders">("players");
  const [when, setWhen] = useState<"week" | "all">("all");

  const { data, isPending } = useQuery({
    queryKey: ["leaderboard-preview", who, when, user?.id],
    queryFn: async (): Promise<Row[]> => {
      if (who === "spiders") {
        let q = supabase.from("spiders").select("id, nickname, species, image_url, power_score, owner_id, profiles(display_name)").eq("is_approved", true);
        if (when === "week") q = q.gte("created_at", weekStartIso());
        const { data, error } = await q.order("power_score", { ascending: false }).limit(5);
        if (error) throw error;
        return (data ?? []).map((s: any) => ({ id: s.id, to: `/spiders/${s.id}`, name: s.nickname, detail: `${splitSpecies(s.species).common}, ${s.profiles?.display_name ?? "a player"}`, image: s.image_url, score: s.power_score, mine: s.owner_id === user?.id, round: false }));
      }
      let rows: any[] | null = null;
      if (when === "week") {
        const { data: id } = await supabase.rpc("get_current_week");
        const res = id ? await supabase.rpc("get_user_rankings_weekly", { week_id_param: id as string }) : null;
        rows = (res?.data as any[]) ?? [];
      } else {
        const { data, error } = await supabase.rpc("get_user_rankings_all_time");
        if (error) throw error;
        rows = data as any[];
      }
      return (rows ?? []).slice(0, 5).map((u) => {
        const n = u.spider_count ?? u.week_spider_count ?? 0;
        return { id: u.user_id, to: `/collection/${u.user_id}`, name: u.display_name || "A player", detail: `${n} spider${n === 1 ? "" : "s"}`, image: u.avatar_url, score: u.ranking_score ?? u.total_power_score ?? u.week_power_score ?? 0, mine: u.user_id === user?.id, round: true };
      });
    },
  });

  return (
    <section aria-labelledby="board-title">
      <SectionHeading id="board-title" title="Leaderboard" action={<Button asChild variant="outline" size="sm"><Link to="/leaderboard">See all</Link></Button>} />
      <div className="mb-3 flex flex-wrap gap-2">
        <Segmented label="Show" value={who} onChange={setWho} options={[{ value: "players", label: "Players" }, { value: "spiders", label: "Spiders" }]} className="flex-1 sm:flex-none" />
        <Segmented label="Period" value={when} onChange={setWhen} options={[{ value: "all", label: "All time" }, { value: "week", label: "This week" }]} className="flex-1 sm:flex-none" />
      </div>
      <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {isPending ? Array.from({ length: 5 }, (_, i) => <li key={i} className="h-[4.25rem] animate-pulse" />)
          : !data?.length ? <li className="p-6 text-sm text-muted-foreground">Nobody is on the board {when === "week" ? "this week" : ""} yet. Upload a spider to be first.</li>
          : data.map((r, i) => (
            <li key={r.id}>
              <Link to={r.to} className={cn("flex min-h-[4.25rem] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent", r.mine && "bg-primary/10")}>
                <span className="font-score w-6 shrink-0 text-center text-lg font-bold text-muted-foreground">{i + 1}</span>
                {r.image ? <img src={r.image} alt="" className={cn("h-11 w-11 shrink-0 object-cover", r.round ? "rounded-full" : "rounded-lg")} />
                  : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary font-semibold text-muted-foreground">{r.name.charAt(0).toUpperCase()}</span>}
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.name}{r.mine && <span className="ml-2 text-sm font-normal text-primary">You</span>}</span><span className="block truncate text-sm text-muted-foreground">{r.detail}</span></span>
                <span className="font-score text-xl font-bold">{r.score.toLocaleString("en-US")}</span>
              </Link>
            </li>
          ))}
      </ol>
    </section>
  );
}
