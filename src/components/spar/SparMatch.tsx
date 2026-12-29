import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { STAT_KEYS, type StatKey } from "@/lib/tournament";
import { cn } from "@/lib/utils";
import type { SparResult, SparringSpider } from "./useSparring";

export const ATTRIBUTE_NAMES: Record<StatKey, string> = { hit_points: "HP", damage: "Damage", speed: "Speed", defense: "Defense", venom: "Venom", webcraft: "Webcraft" };
const STEP_MS = 1300;

function Fighter({ name, image, power, score, side, lost }: { name: string; image: string; power: number; score: number; side: "left" | "right"; lost: boolean }) {
  return (
    <div className={cn("min-w-0 transition-opacity duration-300", lost && "opacity-45", side === "right" && "text-right")}>
      <img src={image} alt="" className="aspect-square w-full rounded-xl object-cover" />
      <div className={cn("mt-3 flex items-start justify-between gap-2", side === "right" && "flex-row-reverse")}>
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-sm text-muted-foreground"><span className="font-score text-base font-semibold text-foreground">{power}</span> Power</p>
        </div>
        <span className="font-score text-4xl font-bold leading-none">{score}</span>
      </div>
    </div>
  );
}

/** Plays a finished match one round at a time. The result is already saved before this opens. */
export default function SparMatch({ mine, result, onClose }: { mine: SparringSpider; result: SparResult; onClose: () => void }) {
  const total = result.rounds.length;
  const [shown, setShown] = useState(() => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? total : 0));
  const done = shown >= total;
  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setShown((n) => n + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [shown, done]);

  const seen = result.rounds.slice(0, shown);
  const a = seen.filter((r) => r.winner === "a").length;
  const gains = STAT_KEYS.filter((k) => result.gains[k]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogTitle className="font-display pr-8 text-xl font-bold" aria-live="polite">
          {done ? (result.won ? `${mine.nickname} wins` : `${result.opponent.nickname} wins`) : `Round ${shown + 1}`}
        </DialogTitle>
        <DialogDescription className="sr-only">Best of three against {result.opponent.nickname}, caught by {result.opponent.owner_name}.</DialogDescription>

        <div className="grid grid-cols-2 gap-4">
          <Fighter side="left" name={mine.nickname} image={mine.image_url} power={result.power_before} score={a} lost={done && !result.won} />
          <Fighter side="right" name={result.opponent.nickname} image={result.opponent.image_url} power={result.opponent.power_score} score={shown - a} lost={done && result.won} />
        </div>

        <ol className="divide-y divide-border rounded-xl bg-secondary/60">
          {result.rounds.map((r, i) => {
            const visible = i < shown;
            return (
              <li key={i} className="grid min-h-12 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 text-sm">
                <span className={cn("font-medium", visible && r.winner === "a" ? "text-success" : "text-muted-foreground")}>{visible && (r.winner === "a" ? "Won" : "Lost")}</span>
                <span className="font-semibold">{visible ? ATTRIBUTE_NAMES[r.attribute] : i === shown ? "…" : ""}</span>
                <span className={cn("text-right font-medium", visible && r.winner === "b" ? "text-success" : "text-muted-foreground")}>{visible && (r.winner === "b" ? "Won" : "Lost")}</span>
              </li>
            );
          })}
        </ol>

        {done ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{result.commentary}</p>
            {gains.length > 0 ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-success/40 px-4 py-3">
                {gains.map((k) => <span key={k} className="font-semibold"><span className="font-score mr-1.5 text-xl text-success">+{result.gains[k]}</span>{ATTRIBUTE_NAMES[k]}</span>)}
                <span className="ml-auto text-sm text-muted-foreground">Power <span className="font-score text-base font-semibold text-foreground">{result.power_before} to {result.power_after}</span></span>
              </div>
            ) : (
              <p className="rounded-xl bg-secondary/60 px-4 py-3 text-sm">{result.won ? `${mine.nickname} has already earned all it can for now.` : `${mine.nickname} keeps every point. Losing a spar costs nothing.`}</p>
            )}
            <Button size="lg" className="w-full" onClick={onClose}>{result.left > 0 ? `Done, ${result.left} left today` : "Done"}</Button>
          </div>
        ) : (
          <Button variant="outline" className="w-full" onClick={() => setShown(total)}>Skip to the result</Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
