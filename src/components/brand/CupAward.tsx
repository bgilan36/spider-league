import { cn } from "@/lib/utils";
import type { CupResult } from "@/lib/cupAward";
import { cupWeekLabel } from "@/lib/tournament";
import { artUrl, RATIO, type Surface } from "./art";

/** The full Spider League logo with its web and the word CHAMPION in gold, for wherever a Cup winner is
 *  presented. It needs a verified result to draw anything, so it can't appear on a live Cup. Keep it 150px or wider so the word reads. */
export function CupLogo({ result, width, surface = "dark", className }: { result: CupResult | null | undefined; width: number; surface?: Surface; className?: string }) {
  if (!result) return null;
  return <img src={artUrl("champion", "lockup", surface)} alt="Spider League Champion" width={width} height={Math.round(width / RATIO.lockup)} decoding="async" className={cn("block shrink-0", className)} />;
}

/** The same words on one line, for narrower spots. 180px or wider. */
export function CupWordmark({ result, width, surface = "dark", className }: { result: CupResult | null | undefined; width: number; surface?: Surface; className?: string }) {
  if (!result) return null;
  return <img src={artUrl("champion", "wordmark", surface)} alt="Spider League Champion" width={width} height={Math.round(width / RATIO.wordmark)} decoding="async" className={cn("block shrink-0", className)} />;
}

/** The gold crown that sits beside the winner's name. */
export function CupCrown({ result, width = 32, surface = "dark", className }: { result: CupResult | null | undefined; width?: number; surface?: Surface; className?: string }) {
  if (!result) return null;
  return <img src={artUrl("champion", "crown", surface)} alt="" width={width} height={Math.round(width / RATIO.crown)} className={cn("inline-block shrink-0", className)} />;
}

/** "Cup champion, week of Dec 21" in gold. Says it once, in real text. `short` is for under the logo, which already says champion. */
export function CupTitle({ result, short, className }: { result: CupResult | null | undefined; short?: boolean; className?: string }) {
  if (!result) return null;
  if (short) return <span className={cn("block text-sm font-semibold leading-snug text-champion", className)}>{cupWeekLabel(result.week).replace(/^w/, "W")}</span>;
  return <span className={cn("block text-sm font-semibold leading-snug text-champion", className)}>Cup champion, <span className="whitespace-nowrap">{cupWeekLabel(result.week)}</span></span>;
}
