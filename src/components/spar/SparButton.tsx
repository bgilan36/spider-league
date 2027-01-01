import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Loader2, Swords } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/auth/AuthProvider";
import CreateAccountLink from "@/components/auth/CreateAccountLink";
import { isStarterSpider } from "@/lib/tournament";
import { cn } from "@/lib/utils";
import { difficultyOf, earnsPoints } from "../../../supabase/functions/_shared/matchup.ts";
import type { LiveFight } from "./fight";
import SparFight from "./SparFight";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { callSpar, SparError, untilReset, useSparring, type SparringSpider } from "./useSparring";

export interface SparTarget { id: string; owner_id?: string; nickname: string; species: string; image_url: string; power_score: number; is_approved?: boolean }

/** Real, approved catches can spar. Starter spiders can't, and neither can a demo player's. */
const canSpar = (s: SparTarget, demoOwner?: boolean) => !!s.owner_id && s.is_approved !== false && !demoOwner && !isStarterSpider(s);

/**
 * "Spar" wherever a spider is shown. On your own spider it opens this week's opponents with it picked.
 * On someone else's it lets you choose which of yours takes it on, then starts the match right there.
 */
export default function SparButton({ spider, demoOwner, label, onDone, onNavigate, ...button }: { spider: SparTarget; demoOwner?: boolean; label?: string; onDone?: () => void; onNavigate?: () => void } & Omit<ButtonProps, "onClick" | "asChild">) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [match, setMatch] = useState<{ live: LiveFight; left: number } | null>(null);
  if (!canSpar(spider, demoOwner)) return null;

  if (!user) return <CreateAccountLink next={`/spiders/${spider.id}`} onNavigate={onNavigate} {...button}><Swords />{label ?? "Join to spar"}</CreateAccountLink>;
  if (user.id === spider.owner_id) return <Button asChild {...button}><Link to="/" state={{ sparWith: spider.id }} onClick={onNavigate}><Swords />{label ?? "Spar now"}</Link></Button>;
  return (
    <>
      <Button {...button} onClick={() => setOpen(true)} aria-label={`Spar against ${spider.nickname}`}><Swords />{label ?? `Spar against ${spider.nickname}`}</Button>
      {open && <ChooseMine foe={spider} userId={user.id} onClose={() => setOpen(false)} onNavigate={onNavigate} onStart={(live, left) => { setOpen(false); setMatch({ live, left }); }} />}
      {match && <SparFight live={match.live} left={match.left} onClose={() => { setMatch(null); onDone?.(); }} />}
    </>
  );
}

function odds(mine: SparringSpider, foe: SparTarget) {
  if (!earnsPoints(mine.power_score, foe.power_score)) return "Too strong for this one to earn points";
  if (mine.room === 0) return "Has earned all it can this week";
  const d = difficultyOf(mine.power_score, foe.power_score);
  return d === "tougher" ? "Underdog, a win is worth 1 more" : d === "easier" ? "Slight favorite" : "Even match";
}

function ChooseMine({ foe, userId, onClose, onStart, onNavigate }: { foe: SparTarget; userId: string; onClose: () => void; onStart: (live: LiveFight, left: number) => void; onNavigate?: () => void }) {
  const { data, isPending, isError, refetch, refresh } = useSparring(userId);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<{ key: string; id: string } | null>(null);

  // Fairest matches first, and the fairest one that can still earn is picked already.
  const gap = (s: SparringSpider) => Math.abs(s.power_score - foe.power_score);
  const mine = [...(data?.spiders ?? [])].sort((a, b) => gap(a) - gap(b));
  const best = mine.find((s) => s.room > 0 && earnsPoints(s.power_score, foe.power_score)) ?? mine[0];
  const choice = mine.find((s) => s.id === picked) ?? best;

  const start = async () => {
    if (!choice || busy) return;
    setBusy(true); setError("");
    // The same id is reused if this exact match is retried, so a dropped connection can't spend two turns.
    const key = `${choice.id}:${foe.id}:${data?.left}`;
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    try {
      const live = await callSpar<LiveFight>({ action: "start", direct: true, spider_id: choice.id, opponent_id: foe.id, request_id: request.current.id });
      const left = Math.max(0, (data?.left ?? 1) - 1);
      refresh();
      onStart(live, left);
    } catch (e) {
      const err = e as SparError;
      setError(err.message);
      if (err.code) refresh();
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[92dvh] w-[95vw] max-w-md flex-col gap-4">
        <div className="flex items-center gap-4 pr-8">
          <SmallPhoto src={foe.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0">
            <DialogTitle className="font-display break-words text-xl font-bold leading-tight">Spar against {foe.nickname}</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted-foreground"><span className="font-score text-base font-bold text-foreground">{foe.power_score}</span> Power</DialogDescription>
          </div>
        </div>

        {isPending ? <div className="space-y-2" role="status" aria-label="Loading your spiders">{[0, 1, 2].map((i) => <div key={i} className="h-[4.5rem] animate-pulse rounded-xl bg-secondary/60" />)}</div>
          : isError || !data ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Your spiders didn't load.</p><Button variant="outline" size="sm" onClick={() => refetch()}>Try again</Button></div>
          : data.live ? (
            <>
              <p className="text-sm">{data.live.mine.nickname} is still in the ring with {data.live.opponent.nickname}. Finish that match first.</p>
              <Button onClick={() => onStart(data.live!, data.left)}>Back to the match</Button>
            </>
          ) : data.left === 0 ? <p className="text-sm">You've used today's {data.perDay} matches. You get {data.perDay} more in {untilReset(data.resetsAt)}.</p>
          : !choice ? (
            <>
              <p className="text-sm">Sparring takes a spider you caught yourself. Until then, your starter can play in the demo tournament.</p>
              <div className="grid grid-cols-2 gap-3"><Button asChild><Link to="/demo" onClick={onNavigate}>Play the demo</Link></Button><Button asChild variant="outline"><Link to="/upload" onClick={onNavigate}>Upload a spider</Link></Button></div>
            </>
          ) : (
            <>
              <div className="flex min-h-0 flex-col">
                <p id="spar-mine" className="mb-2 text-sm text-muted-foreground">Choose your spider</p>
                <div role="group" aria-labelledby="spar-mine" className="-mx-1 min-h-0 space-y-2 overflow-y-auto px-1 py-0.5">
                  {mine.map((s) => {
                    const on = s.id === choice.id;
                    return (
                      <button key={s.id} type="button" aria-pressed={on} onClick={() => setPicked(s.id)} className={cn("flex w-full items-center gap-3 rounded-xl border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", on ? "border-primary bg-primary/10" : "border-border hover:bg-accent")}>
                        <SmallPhoto src={s.image_url} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{s.nickname}</span>
                          <span className="block text-sm text-muted-foreground">{odds(s, foe)}</span>
                        </span>
                        <span className="font-score text-xl font-bold">{s.power_score}</span>
                        <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{on && <Check className="h-4 w-4" />}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="shrink-0">
                {error && <p role="alert" className="mb-2 text-sm text-destructive">{error}</p>}
                <Button size="lg" className="w-full" onClick={start} disabled={busy}>{busy && <Loader2 className="animate-spin" />}Start with {choice.nickname}</Button>
                <p className="mt-2 text-center text-sm text-muted-foreground">{data.left} of {data.perDay} matches left today</p>
              </div>
            </>
          )}
      </DialogContent>
    </Dialog>
  );
}
