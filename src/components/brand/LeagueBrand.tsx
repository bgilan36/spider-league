import { cn } from "@/lib/utils";
import { artUrl, RATIO, type Surface } from "./art";

interface Props {
  /** horizontal: headers. display: welcome and sign-in. symbol: 48px and up. micro: smaller than 48px. */
  layout?: "horizontal" | "display" | "symbol" | "micro" | "wordmark";
  /** What's directly under the logo, not the page's theme. */
  surface?: Surface;
  width: number;
  /** True when a link or nearby text already says Spider League. */
  decorative?: boolean;
  className?: string;
}

/** The Spider League logo. Always Ice: the gold version belongs to Cup winners and lives in CupAward. */
export default function LeagueBrand({ layout = "horizontal", surface = "dark", width, decorative = false, className }: Props) {
  return <img src={artUrl("league", layout, surface)} alt={decorative ? "" : "Spider League"} width={width} height={Math.round(width / RATIO[layout])} decoding="async" className={cn("block shrink-0", className)} />;
}
