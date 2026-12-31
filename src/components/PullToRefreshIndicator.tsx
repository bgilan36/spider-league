import { ArrowDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** The arrow that follows a pull from the top of the page on a phone. */
export const PullToRefreshIndicator = ({ pullDistance, isRefreshing, progress, shouldTrigger }: { pullDistance: number; isRefreshing: boolean; progress: number; shouldTrigger: boolean }) => {
  if (!pullDistance && !isRefreshing) return null;
  const ready = shouldTrigger || isRefreshing;
  return (
    <div role="status" aria-label={isRefreshing ? "Refreshing" : undefined} className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center" style={{ paddingTop: isRefreshing ? 24 : Math.max(pullDistance - 20, 0) }}>
      <span className={cn("grid h-10 w-10 place-items-center rounded-full shadow-lg transition-colors", ready ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")} style={{ transform: `scale(${isRefreshing ? 1 : 0.5 + progress * 0.5})` }}>
        {isRefreshing ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowDown className={cn("h-5 w-5 transition-transform", shouldTrigger && "rotate-180")} />}
      </span>
    </div>
  );
};
