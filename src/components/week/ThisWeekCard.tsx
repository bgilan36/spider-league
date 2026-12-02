import { useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Clock, Trophy, Sparkles, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useThisWeek, useCountdown, type MySpider } from "@/hooks/useThisWeek";
import { TOURNAMENT, logEvent, weekLabel } from "@/lib/tournament";
import { cn } from "@/lib/utils";
import ChampionReveal from "@/components/week/ChampionReveal";
import LiveBracketPreview from "@/components/week/LiveBracketPreview";

function Countdown({ locksAt }: { locksAt: string }) {
  const c = useCountdown(locksAt);
  if (!c) return null;
  const cells = [
    { v: c.d, l: "days" }, { v: c.h, l: "hrs" }, { v: c.m, l: "min" }, { v: c.s, l: "sec" },
  ];
  return (
    <div className="grid grid-cols-4 gap-2" aria-label="Time until entries lock">
      {cells.map((x) => (
        <div key={x.l} className="rounded-lg bg-background/60 border border-border py-2 text-center">
          <div className="text-2xl font-black tabular-nums leading-none">{String(x.v).padStart(2, "0")}</div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">{x.l}</div>
        </div>
      ))}
    </div>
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
    toast({ title: "Entries updated", description: `${draft.length} spider${draft.length === 1 ? "" : "s"} entered.` });
    setSwapOpen(false);
    tw.reload();
  };

  return (
    <div className="space-y-4">
      {tw.unwatched && (() => {
        const champ = tw.unwatchedBracket?.participants.find((p) => p.id === tw.unwatchedBracket?.champion_participant_id) ?? null;
        if (!champ) {
          return (
            <Link
              to={`/week/${tw.unwatched.id}`}
              className="flex items-center gap-3 rounded-xl border border-border bg-card/60 p-3 transition-colors hover:border-primary/40"
            >
              <Trophy className="h-5 w-5 text-primary shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">Your results are in</div>
                <div className="truncate text-xs text-muted-foreground">{weekLabel(tw.unwatched)} · watch the Global Cup</div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          );
        }
        return (
          <div className="space-y-2">
            <ChampionReveal
              champion={champ}
              title={`Global Cup Champion · ${weekLabel(tw.unwatched)}`}
              recap={tw.unwatchedBracket?.final_recap ?? null}
              variant="compact"
            />
            <Button asChild variant="secondary" size="sm" className="w-full h-11 text-sm font-semibold">
              <Link to={`/week/${tw.unwatched.id}`}>
                <Trophy className="mr-2 h-4 w-4" /> Watch the Global Cup
              </Link>
            </Button>
          </div>
        );
      })()}

      <Card className="overflow-hidden border-border">
        <div className="border-b border-border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Trophy className="h-4 w-4 text-primary" /> Every Sunday · {TOURNAMENT.LOCK_LABEL}
          </div>
          <h2 className="mt-2 text-xl sm:text-2xl font-bold">The Global Cup</h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Catch your contenders during the week. On Sunday, the field locks and the bracket plays out until one champion remains.
          </p>
        </div>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-primary">Entries close in</div>
              <h3 className="text-lg sm:text-xl font-black">{weekLabel(tw.week)}</h3>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground pt-1">
              <Clock className="h-3.5 w-3.5" /> Locks {TOURNAMENT.LOCK_LABEL}
            </div>
          </div>

          {tw.week ? <Countdown locksAt={tw.week.locks_at} /> : (
            <p className="text-sm text-muted-foreground">This week's bracket is being played out. The next week opens shortly.</p>
          )}

          <Button asChild size="lg" className="hidden md:flex w-full h-12 text-base font-semibold">
            <Link to="/upload"><Camera className="mr-2 h-5 w-5" /> Catch a contender</Link>
          </Button>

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
                  The <b>Global Cup</b> is for this week's catches only. Catch a spider before {TOURNAMENT.LOCK_LABEL} to enter.
                </p>

              </div>
            )}
          </div>

          {tw.lastPublished && !tw.unwatched && (
            <Link to={`/week/${tw.lastPublished.id}`} className="flex items-center justify-between text-sm text-muted-foreground hover:text-foreground">
              <span className="flex items-center gap-2"><Sparkles className="h-4 w-4" /> Rewatch {weekLabel(tw.lastPublished)}</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </CardContent>
      </Card>

      <Dialog open={swapOpen} onOpenChange={setSwapOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Choose your entries</DialogTitle>
            <DialogDescription>Pick up to {max} of this week's catches — only spiders caught since this week opened are eligible. They enter the Global Cup.</DialogDescription>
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
