import { cn } from "@/lib/utils";
import type { CupResult } from "@/lib/cupAward";
import { cupWeekLabel } from "@/lib/tournament";
import { artUrl, RATIO, type Surface } from "./art";

/** The gold crest. It needs a verified result to draw anything, so it can't appear on a live Cup. */
export function CupCrest({ result, width, surface = "dark", className }: { result: CupResult | null | undefined; width: number; surface?: Surface; className?: string }) {
  if (!result) return null;
  return <img src={artUrl("champion", "symbol", surface)} alt="" width={width} height={Math.round(width / RATIO.symbol)} decoding="async" className={cn("block shrink-0", className)} />;
}

/** The full Spider League logo with its web in gold, for the reigning champion. Same rule: no verified result, no logo. */
export function CupLogo({ result, width, surface = "dark", className }: { result: CupResult | null | undefined; width: number; surface?: Surface; className?: string }) {
  if (!result) return null;
  return <img src={artUrl("champion", "display", surface)} alt="" width={width} height={Math.round(width / RATIO.display)} decoding="async" className={cn("block shrink-0", className)} />;
}

/** The gold crown that sits beside the winner's name. */
export function CupCrown({ result, width = 32, surface = "dark", className }: { result: CupResult | null | undefined; width?: number; surface?: Surface; className?: string }) {
  if (!result) return null;
  return <img src={artUrl("champion", "crown", surface)} alt="" width={width} height={Math.round(width / RATIO.crown)} className={cn("inline-block shrink-0", className)} />;
}

/** "Cup champion, week of Dec 21" in gold. Says it once, in real text. */
export function CupTitle({ result, className }: { result: CupResult | null | undefined; className?: string }) {
  if (!result) return null;
  return <span className={cn("block text-sm font-semibold leading-snug text-champion", className)}>Cup champion, <span className="whitespace-nowrap">{cupWeekLabel(result.week)}</span></span>;
}
