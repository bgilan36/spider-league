import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Share2 } from "lucide-react";
import { CupCrown, CupTitle } from "@/components/brand/CupAward";
import { ScrollRow, useScrollRow } from "@/components/ui/scroll-row";
import SectionHeading from "@/components/ui/section-heading";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { trophyResult } from "@/lib/cupAward";
import { cupShareUrl, logEvent, weekLabel } from "@/lib/tournament";

const db = supabase as any;

/** Permanent trophies for a player. Hidden when they have none. */
export default function TrophyShelf({ userId }: { userId: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    (async () => {
      const { data } = await db.from("trophies").select("id, kind, week_id, pod_id, spider_id, user_id, game_weeks(id, status, published_at, is_test, no_cup_reason, champion_spider_id, starts_at, display_name)")
        .eq("user_id", userId).order("created_at", { ascending: false });
      // A Cup trophy only shows while the official result still names that spider.
      const list = ((data ?? []) as any[]).map((t) => ({ ...t, result: trophyResult(t, t.game_weeks) })).filter((t) => t.kind !== "global_cup" || t.result);
      const sIds = [...new Set(list.map((t) => t.spider_id))];
      const pIds = [...new Set(list.map((t) => t.pod_id).filter(Boolean))];
      const [{ data: sp }, { data: pods }] = await Promise.all([
        sIds.length ? db.from("spiders").select("id, nickname, image_url").in("id", sIds) : Promise.resolve({ data: [] }),
        pIds.length ? db.from("private_leagues").select("id, name").in("id", pIds) : Promise.resolve({ data: [] }),
      ]);
      const sm = new Map((sp ?? []).map((s: any) => [s.id, s]));
      const pm = new Map((pods ?? []).map((p: any) => [p.id, p]));
      setRows(list.map((t) => ({ ...t, spiders: sm.get(t.spider_id), private_leagues: pm.get(t.pod_id) })));
    })();
  }, [userId]);
  const row = useScrollRow({ count: rows.length });
  if (!rows.length) return null;

  const share = async (weekId: string) => {
    logEvent("share_clicked", { surface: "trophy" }, weekId);
    const url = cupShareUrl(weekId);
    try {
      if (navigator.share) await navigator.share({ title: "Spider League Spider Cup", url });
      else { await navigator.clipboard.writeText(url); toast({ title: "Link copied" }); }
    } catch { /* cancelled */ }
  };

  return (
    <section aria-labelledby="trophies-title">
      <SectionHeading id="trophies-title" title="Trophies" />
      <ScrollRow row={row} label="Trophies">
        {rows.map((t) => (
          <div key={t.id} className="flex w-[20rem] max-w-[86vw] shrink-0 snap-start items-center gap-3 rounded-xl bg-card p-2.5">
            {t.spiders?.image_url ? <img src={t.spiders.image_url} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <span className="h-14 w-14 rounded-lg bg-secondary" />}
            <Link to={`/week/${t.week_id}`} className="min-w-0 flex-1 hover:underline">
              <span className="flex items-center gap-2 font-semibold"><span className="truncate">{t.spiders?.nickname ?? "Spider"}</span><CupCrown result={t.result} width={30} /></span>
              {t.result ? <CupTitle result={t.result} className="mt-0.5" /> : <span className="mt-0.5 block text-sm text-muted-foreground">Won {t.private_leagues?.name ?? "a pod"}, {weekLabel(t.game_weeks).replace(/^W/, "w")}</span>}
            </Link>
            {t.kind === "global_cup" && <Button size="icon" variant="ghost" aria-label="Share this trophy" onClick={() => share(t.week_id)}><Share2 /></Button>}
          </div>
        ))}
      </ScrollRow>
    </section>
  );
}
