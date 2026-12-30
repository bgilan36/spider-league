import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Play } from "lucide-react";
import { CupCrown, CupTitle } from "@/components/brand/CupAward";
import LeagueBrand from "@/components/brand/LeagueBrand";
import ReigningChampion from "@/components/week/ReigningChampion";
import SectionHeading from "@/components/ui/section-heading";
import { ScrollArrows, ScrollRow, useScrollRow } from "@/components/ui/scroll-row";
import { supabase } from "@/integrations/supabase/client";
import { cupResult } from "@/lib/cupAward";
import { withIdentified } from "@/lib/identified";
import { splitSpecies } from "@/lib/species.js";
import { weekLabel, type Bracket, type GameWeek } from "@/lib/tournament";

const db = supabase as any;
const PAGE = 8;

interface ChampRow { week: GameWeek; bracket: Bracket }

/**
 * The reigning champion, then earlier Cups in one row that scrolls sideways. Older weeks load as you reach the end.
 * `hideWinnerOf` keeps a result the player hasn't watched yet under wraps.
 */
export default function PastChampions({ hideWinnerOf }: { hideWinnerOf?: string | null }) {
  const [rows, setRows] = useState<ChampRow[]>([]);
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const next = useRef(0);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      const from = next.current;
      const { data: weeks, error } = await db.from("game_weeks").select("*").eq("status", "published").eq("is_test", false)
        .order("starts_at", { ascending: false }).range(from, from + PAGE - 1);
      if (error) throw error;
      const list = (weeks ?? []) as GameWeek[];
      next.current = from + list.length;
      if (list.length < PAGE) setMore(false);
      if (!list.length) return;
      const { data: bs, error: bErr } = await db.from("brackets").select("*").eq("type", "global").in("week_id", list.map((w) => w.id));
      if (bErr) throw bErr;
      const { brackets } = await withIdentified(db, (bs ?? []) as Bracket[]);
      const byWeek = new Map(brackets.map((b) => [b.week_id, b]));
      const found = list.flatMap((week) => {
        const bracket = byWeek.get(week.id);
        return bracket?.champion_participant_id ? [{ week, bracket }] : [];
      });
      setRows((old) => [...old, ...found.filter((f) => !old.some((o) => o.week.id === f.week.id))]);
    } catch (e) {
      console.error("Couldn't load past tournaments", e);
      setMore(false);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (next.current === 0) load(); }, [load]);
  const latest = rows[0];
  const reigning = latest && latest.week.id !== hideWinnerOf ? cupResult(latest.week, latest.bracket) : null;
  const champion = reigning && latest.bracket.participants.find((p) => p.id === reigning.winnerParticipantId);
  const earlier = champion ? rows.slice(1) : rows;
  const row = useScrollRow({ count: earlier.length, onNearEnd: more && !loading ? load : undefined });

  if (!rows.length) return null;

  return (
    <div className="space-y-12 sm:space-y-16">
    {champion && <ReigningChampion result={reigning} champion={champion} />}
    {earlier.length > 0 && <section aria-labelledby="past-title">
      <SectionHeading id="past-title" title="Past tournaments" action={<ScrollArrows edges={row.edges} move={row.move} label="tournaments" />} />
      <ScrollRow row={row} label="Past tournaments">
        {earlier.map(({ week, bracket }) => {
          const champ = bracket.participants.find((p) => p.id === bracket.champion_participant_id);
          if (!champ) return null;
          const hidden = week.id === hideWinnerOf;
          const result = hidden ? null : cupResult(week, bracket);
          return (
            <Link
              key={week.id}
              to={`/week/${week.id}`}
              aria-label={hidden ? `${weekLabel(week)}: watch the results` : `${weekLabel(week)}: ${champ.name} won. Watch the tournament`}
              className="group w-[62%] shrink-0 snap-start sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3rem)/4)]"
            >
              <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-secondary">
                {hidden ? (
                  <div className="grid h-full place-items-center p-6 text-center">
                    <div>
                      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground"><Play className="ml-0.5 h-6 w-6" fill="currentColor" /></span>
                      <p className="mt-4 font-semibold">Results are in</p>
                      <p className="mt-1 text-sm text-muted-foreground">Watch the Cup to see who won.</p>
                    </div>
                  </div>
                ) : champ.image_url ? (
                  <img src={champ.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none" />
                ) : (
                  <div className="grid h-full place-items-center"><LeagueBrand layout="symbol" width={72} decorative /></div>
                )}
                {!hidden && <span className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-background/85 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Play className="ml-0.5 h-4 w-4" fill="currentColor" /></span>}
              </div>
              {hidden ? <p className="mt-3 text-sm text-muted-foreground">{weekLabel(week)}</p> : (
                <>
                  <p className="mt-3 flex items-center gap-2 text-base font-semibold"><span className="truncate">{champ.name}</span><CupCrown result={result} width={30} /></p>
                  {result ? <CupTitle result={result} className="mt-0.5" /> : <p className="mt-0.5 text-sm text-muted-foreground">Winner, {weekLabel(week).replace(/^W/, "w")}</p>}
                  <p className="truncate text-sm text-muted-foreground">{splitSpecies(champ.species).common}{champ.owner_name ? `, caught by ${champ.owner_name}` : ""}</p>
                </>
              )}
            </Link>
          );
        })}
        {loading && <div className="grid w-24 shrink-0 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading older tournaments" /></div>}
      </ScrollRow>
    </section>}
    </div>
  );
}
