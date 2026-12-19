import { useState } from "react";
import { Link } from "react-router-dom";
import { Camera, CheckCircle2, Clock, Lock, Play, Sparkles, Trophy, AlertCircle } from "lucide-react";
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
import { isRecentTournament, tournamentCelebrationEndsAt } from "@/lib/homeTournament.js";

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
  const { user, isDemo } = useAuth();
  const { toast } = useToast();
  const [swapOpen, setSwapOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // Keeps the 24-hour treatment current even when Home remains open.
  const celebrationCountdown = useCountdown(tournamentCelebrationEndsAt(tw.lastPublished));
  const celebrate = !!celebrationCountdown?.ms && isRecentTournament(tw.lastPublished);

  if (tw.loading && !tw.week) {
    return <Card className="border-primary/30"><CardContent className="p-6 h-48 animate-pulse" /></Card>;
  }

  const entries = tw.entryIds.map((id) => tw.fresh.find((s) => s.id === id)).filter(Boolean) as MySpider[];
  const max = TOURNAMENT.MAX_ENTRIES_PER_USER;
  const activeWeekId = tw.week?.id ?? tw.lockedWeek?.id;
  const lockPassed = tw.week ? new Date(tw.week.locks_at).getTime() <= Date.now() : false;
  const isLocked = (!tw.week && !!tw.lockedWeek) || lockPassed;
  type StatusKind =
    | "entries_locked"
    | "eligible_catches"
    | "new_player"
    | "no_eligible_catch";

  const statusKind: StatusKind = isLocked
        ? "entries_locked"
        : entries.length > 0
          ? "eligible_catches"
          : tw.totalSpiders === 0
            ? "new_player"
            : "no_eligible_catch";

  const lockLabel = TOURNAMENT.LOCK_LABEL.replace(/(\d)(am|pm)/, "$1 $2").replace("PT", "Pacific Time");

  const statusConfig: Record<StatusKind, {
    badge: string;
    icon: typeof Trophy;
    title: string;
    description: string;
    ctaLabel: string;
    ctaTo: string;
    ctaIcon: typeof Camera;
    secondaryLabel?: string;
    secondaryTo?: string;
  }> = {
    entries_locked: {
      badge: "Entries locked",
      icon: Lock,
      title: "Lineups are locked for Sunday",
      description: `Your confirmed entries are set. Results publish Sunday shortly after 5 pm Pacific Time.`,
      ctaLabel: "View Spider Cup",
      ctaTo: activeWeekId ? `/week/${activeWeekId}` : "/",
      ctaIcon: Trophy,
    },
    eligible_catches: {
      badge: `Entered · ${entries.length}/${max}`,
      icon: CheckCircle2,
      title: "You're in this week's Spider Cup",
      description: entries.length < max
        ? `One eligible spider is enough to compete. You can add up to ${max - entries.length} more optional catch${max - entries.length === 1 ? "" : "es"} before ${lockLabel}.`
        : `Your ${max}-spider lineup is full. You can swap contenders any time before ${lockLabel}.`,
      ctaLabel: entries.length < max ? "Upload a spider" : "View full bracket",
      ctaTo: entries.length < max ? "/upload" : activeWeekId ? `/week/${activeWeekId}` : "/",
      ctaIcon: entries.length < max ? Camera : Trophy,
    },
    new_player: {
      badge: "New player",
      icon: Sparkles,
      title: "Catch your first spider to enter",
      description: "Photograph a real spider in clear light and crop to frame it. One eligible spider is enough to enter Sunday's Spider Cup.",
      ctaLabel: "Upload a spider",
      ctaTo: "/upload",
      ctaIcon: Camera,
      secondaryLabel: "Explore Spider Dex",
      secondaryTo: "/dex",
    },
    no_eligible_catch: {
      badge: "Not entered yet",
      icon: Camera,
      title: "Catch a contender for this week",
      description: "Only spiders caught this week can enter the Spider Cup. One fresh catch is enough to participate — up to 3 is optional.",
      ctaLabel: "Upload a spider",
      ctaTo: "/upload",
      ctaIcon: Camera,
    },
  };

  const current = statusConfig[statusKind];
  const StatusIcon = current.icon;
  const CtaIcon = current.ctaIcon;
  const displayEntries = statusKind === "entries_locked" && tw.lockedEntries.length > 0 ? tw.lockedEntries : entries;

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
        <div className="border-b border-border bg-card p-4 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Trophy className="h-4 w-4 text-primary" /> The Spider Cup
            </div>
            <Badge variant="outline" className="gap-1.5 border-primary/40 bg-primary/10 text-primary">
              <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {current.badge}
            </Badge>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{current.title}</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">{current.description}</p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg" className="h-11 w-fit max-w-full rounded-lg px-5 text-base font-semibold">
              <Link to="/upload"><Camera className="mr-2 h-4 w-4" aria-hidden="true" /> Upload a spider</Link>
            </Button>
            {current.ctaTo !== "/upload" && (
              <Button asChild variant="outline" size="lg" className="h-11 rounded-lg px-4 text-sm font-medium">
                <Link to={current.ctaTo}><CtaIcon className="mr-2 h-4 w-4" aria-hidden="true" /> {current.ctaLabel}</Link>
              </Button>
            )}
            {current.secondaryLabel && current.secondaryTo && (
              <Button asChild variant="outline" size="lg" className="h-11 rounded-lg px-4 text-sm font-medium">
                <Link to={current.secondaryTo}>{current.secondaryLabel}</Link>
              </Button>
            )}
          </div>
          {tw.week && !lockPassed && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground pt-1">
              <span>Locks {lockLabel}</span>
              <Countdown locksAt={tw.week.locks_at} />
            </div>
          )}
        </div>

        <CardContent className="p-4 sm:p-6 space-y-5">
          {/* Player's lineup shown before the global bracket */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-bold">
                {statusKind === "entries_locked" ? "Confirmed entries" : "My lineup"}{" "}
                <span className="text-muted-foreground font-normal">({displayEntries.length}/{max} max)</span>
              </h3>
              {tw.fresh.length > 0 && tw.week && !lockPassed && (
                <Button variant="ghost" size="sm" onClick={openSwap}>Swap</Button>
              )}
            </div>
            {displayEntries.length > 0 ? (
              <div className="space-y-2">
                {displayEntries.map((s) => (
                  <SpiderTile
                    key={s.id}
                    s={s}
                    badge={statusKind === "entries_locked" ? "Locked" : "Entered"}
                    onClick={tw.week && !lockPassed ? openSwap : undefined}
                  />
                ))}
                {!tw.explicit && tw.fresh.length > max && !lockPassed && (
                  <p className="text-xs text-muted-foreground">We've entered your top {max} by Power. Tap Swap to choose.</p>
                )}
                {displayEntries.length < max && !lockPassed && (
                  <p className="text-xs text-muted-foreground">
                    1 spider is enough to enter — {max - displayEntries.length} optional slot{max - displayEntries.length === 1 ? "" : "s"} remaining before {lockLabel}.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border p-4">
                <p className="text-sm text-muted-foreground">
                  No spiders entered yet. One fresh catch this week is enough to join the Spider Cup (up to {max} optional slots).
                </p>
              </div>
            )}
          </div>

          {/* Compact tournament summary with link to full bracket */}
          {tw.week && (
            <LiveBracketPreview
              weekId={tw.week.id}
              myUserId={user?.id}
              revision={tw.entryIds.join(",")}
              showCatchCta={false}
              compact
            />
          )}
        </CardContent>
      </Card>

      {tw.lastPublished && (
        <section aria-label="Latest tournament" className={cn(
          "rounded-xl border p-4 sm:p-5",
          celebrate ? "border-primary/40 bg-primary/10" : "border-border bg-card",
        )}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                {tw.lastPublished.no_cup_reason ? <AlertCircle className="h-4 w-4 text-muted-foreground" /> : <Trophy className={cn("h-4 w-4", celebrate ? "text-primary" : "text-muted-foreground")} />}
                {tw.lastPublished.no_cup_reason ? "Last week's Spider Cup" : celebrate ? "A new Spider Cup champion is crowned" : "Latest Spider Cup results"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {tw.lastPublished.no_cup_reason || (celebrate ? "The tournament has finished. Replay the bracket and discover who won." : "Revisit the bracket and see how your contenders performed.")}
              </p>
            </div>
            <Button asChild variant="outline" className="h-11 shrink-0">
              <Link to={`/week/${tw.lastPublished.id}`}><Play className="mr-2 h-4 w-4" aria-hidden="true" />{tw.lastPublished.no_cup_reason ? "View week summary" : "Watch my result"}</Link>
            </Button>
          </div>
        </section>
      )}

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
