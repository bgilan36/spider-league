import { useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Clock, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useThisWeek, useCountdown, type MySpider } from "@/hooks/useThisWeek";
import { TOURNAMENT, logEvent } from "@/lib/tournament";
import { useAuth } from "@/auth/AuthProvider";
import { cn } from "@/lib/utils";
import LiveBracketPreview from "@/components/week/LiveBracketPreview";

function Countdown({ locksAt }: { locksAt: string }) {
  const c = useCountdown(locksAt);
  if (!c) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  const text = `${c.d}d ${p(c.h)}h ${p(c.m)}m ${p(c.s)}s`;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-foreground"
      aria-label={`${c.d} days, ${c.h} hours, ${c.m} minutes, ${c.s} seconds left to submit`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="font-medium tabular-nums">{text}</span>
    </span>
  );
}

function SpiderTile({ s, badge, onClick, selected }: { s: MySpider; badge?: string; onClick?: () => void; selected?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg border p-2 text-left transition min-h-[64px]",
        selected ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border bg-card/60 hover:border-primary/50",
      )}
    >
      <img src={s.image_url} alt={s.nickname} className="h-12 w-12 shrink-0 rounded-md object-cover" loading="lazy" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{s.nickname}</div>
        <div className="truncate text-xs text-muted-foreground">{s.species}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-sm font-bold tabular-nums">{s.power_score}</div>
        <div className="text-[10px] text-muted-foreground">Power</div>
      </div>
      {badge && <Badge className="shrink-0 bg-primary/20 text-primary border-primary/40" variant="outline">{badge}</Badge>}
    </button>
  );
}

export default function ThisWeekCard() {
  const tw = useThisWeek();
  const { isDemo } = useAuth();
  const { toast } = useToast();
  const [swapOpen, setSwapOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  if (tw.loading && !tw.week) {
    return <Card className="border-primary/30"><CardContent className="p-6 h-48 animate-pulse" /></Card>;
  }

  const entries = tw.entryIds.map((id) => tw.fresh.find((s) => s.id === id)).filter(Boolean) as MySpider[];
  const max = TOURNAMENT.MAX_ENTRIES_PER_USER;

  const openSwap = () => { setDraft(tw.entryIds); setSwapOpen(true); };
  const toggle = (id: string) => setDraft((d) => d.includes(id) ? d.filter((x) => x !== id) : d.length >= max ? d : [...d, id]);

  const saveEntries = async () => {
    setSaving(true);
    const { data, error } = await supabase.rpc("set_my_week_entries" as any, { p_spider_ids: draft });
    setSaving(false);
    const res = data as any;
    if (error || !res?.ok) { toast({ title: "Couldn't update entries", description: res?.error ?? error?.message, variant: "destructive" }); return; }
    logEvent("entry_changed", { count: draft.length, kind: "fresh" }, tw.week?.id);
    const accountType = isDemo ? "demo" : "real";
    const weekType = tw.week?.is_test ? "test" : "real";
    window.__lovableEvents?.track?.("project.lineup_saved", {
      account_type: accountType,
      entry_count: draft.length,
      week_type: weekType,
    });
    if (draft.length > 0) {
      window.__lovableEvents?.track?.("project.cup_entered", {
        account_type: accountType,
        entry_count: draft.length,
        entry_mode: "explicit",
        week_type: weekType,
      });
    }
    toast({ title: "Entries updated", description: `${draft.length} spider${draft.length === 1 ? "" : "s"} entered.` });
    setSwapOpen(false);
    tw.reload();
  };

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden border-border">
        <div className="border-b border-border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Trophy className="h-4 w-4 text-primary" /> Weekly tournament
          </div>
          <h2 className="mt-2 text-xl sm:text-2xl font-bold">The Spider Cup</h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Catch your contenders during the week. On Sunday, the field locks and the bracket plays out until one champion remains.
          </p>
        </div>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="space-y-3">
            <Button asChild size="lg" className="h-11 w-fit max-w-full rounded-lg px-5 text-base font-semibold">
              <Link to="/upload"><Camera className="mr-2 h-4 w-4" /> Catch a Contender</Link>
            </Button>
            {tw.week ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span>Locks {TOURNAMENT.LOCK_LABEL.replace(/(\d)(am|pm)/, "$1 $2").replace("PT", "Pacific Time")}</span>
                <Countdown locksAt={tw.week.locks_at} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">This week's bracket is being played out. The next week opens shortly.</p>
            )}
          </div>

          {tw.week && <LiveBracketPreview weekId={tw.week.id} revision={tw.entryIds.join(",")} showCatchCta={false} />}

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold">My entries <span className="text-muted-foreground font-normal">({entries.length}/{max})</span></h3>
              {tw.fresh.length > 0 && tw.week && (
                <Button variant="ghost" size="sm" onClick={openSwap}>Swap</Button>
              )}
            </div>
            {entries.length > 0 ? (
              <div className="space-y-2">
                {entries.map((s) => <SpiderTile key={s.id} s={s} badge="Fresh" onClick={openSwap} />)}
                {!tw.explicit && tw.fresh.length > max && (
                  <p className="text-xs text-muted-foreground">We've entered your top {max} by Power. Tap Swap to choose.</p>
                )}
                {tw.fresh.length < max && (
                  <p className="text-xs text-muted-foreground">Only spiders caught this week can enter — catch {max - tw.fresh.length} more before {TOURNAMENT.LOCK_LABEL} to fill your remaining slot{max - tw.fresh.length === 1 ? "" : "s"}.</p>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border p-4 space-y-3">
                <p className="text-sm">
                  The <b>Spider Cup</b> is for this week's catches only. Catch a spider before {TOURNAMENT.LOCK_LABEL} to enter.
                </p>

              </div>
            )}
          </div>

        </CardContent>
      </Card>

      <Dialog open={swapOpen} onOpenChange={setSwapOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Choose your entries</DialogTitle>
            <DialogDescription>Pick up to {max} of this week's catches — only spiders caught since this week opened are eligible. They enter the Spider Cup.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {tw.fresh.map((s) => (
              <SpiderTile key={s.id} s={s} badge={draft.includes(s.id) ? "Entered" : undefined} selected={draft.includes(s.id)} onClick={() => toggle(s.id)} />
            ))}
          </div>
          <Button className="w-full h-12" disabled={saving || draft.length === 0} onClick={saveEntries}>
            Save {draft.length}/{max}
          </Button>
        </DialogContent>
      </Dialog>


    </div>
  );
}
