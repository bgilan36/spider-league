import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Crown, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { weekLabel, type Bracket, type GameWeek } from "@/lib/tournament";

const db = supabase as any;

interface ChampRow {
  week: GameWeek;
  bracket: Bracket;
}

/** Persistent gallery of past Spider Cup champions. Hidden until a week has published. */
export default function PastChampions() {
  const [rows, setRows] = useState<ChampRow[]>([]);

  useEffect(() => {
    (async () => {
      const { data: weeks } = await db
        .from("game_weeks")
        .select("*")
        .eq("status", "published")
        .eq("is_test", false)
        .order("starts_at", { ascending: false })
        .limit(12);
      const list = (weeks ?? []) as GameWeek[];
      if (!list.length) return;
      const { data: bs } = await db
        .from("brackets")
        .select("*")
        .eq("type", "global")
        .in("week_id", list.map((w) => w.id));
      const byWeek = new Map(((bs ?? []) as Bracket[]).map((b) => [b.week_id, b]));
      setRows(
        list
          .flatMap((week) => {
            const bracket = byWeek.get(week.id);
            return bracket?.champion_participant_id ? [{ week, bracket }] : [];
          }),
      );
    })();
  }, []);

  if (!rows.length) return null;

  return (
    <section className="mb-8 sm:mb-10">
      <div className="mb-4 flex items-center gap-2">
        <Crown className="h-4 w-4 text-champion" />
        <h2 className="text-base font-semibold sm:text-lg">Past Tournaments</h2>
      </div>
      <div
        role="region"
        aria-label="Past tournaments"
        tabIndex={0}
        className="grid grid-flow-col auto-cols-[82%] gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory rounded-lg pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:grid-flow-row sm:auto-cols-auto sm:grid-cols-3 sm:overflow-visible sm:pb-0 lg:grid-cols-4"
      >
        {rows.map(({ week, bracket }) => {
          const champ = bracket.participants.find((p) => p.id === bracket.champion_participant_id);
          if (!champ) return null;
          return (
            <article
              key={week.id}
              className="min-w-0 snap-start overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md"
            >
              {champ.image_url ? (
                <img src={champ.image_url} alt={champ.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
              ) : (
                <div className="grid aspect-[4/3] w-full place-items-center bg-muted text-4xl">🕷️</div>
              )}
              <div className="p-3 sm:p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-champion">{weekLabel(week)}</div>
                <div className="mt-2 flex items-center gap-1 text-xs text-champion"><Crown className="h-3 w-3 shrink-0" /> Champion</div>
                <div className="mt-1 break-words text-sm font-semibold sm:text-base">{champ.name}</div>
                <div className="mt-0.5 line-clamp-2 min-h-8 text-xs leading-4 text-muted-foreground">
                  {champ.species}
                  {champ.owner_name ? ` · ${champ.owner_name}` : ""}
                </div>
                <Button asChild variant="outline" size="sm" className="mt-3 w-full">
                  <Link to={`/week/${week.id}`} aria-label={`Watch recap of ${weekLabel(week)}`}>
                    <Play className="mr-1.5 h-3.5 w-3.5" /> Watch recap
                  </Link>
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
