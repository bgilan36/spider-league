import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Something didn't load. Says so plainly, so it can never be mistaken for having nothing. */
export default function LoadFailed({ what, onRetry, className }: { /** "Your spiders", "The leaderboard". */ what: string; onRetry: () => unknown; className?: string }) {
  const [busy, setBusy] = useState(false);
  const again = async () => { setBusy(true); try { await onRetry(); } finally { setBusy(false); } };
  return (
    <div role="alert" className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-2xl bg-card p-5 sm:p-6", className)}>
      <p className="min-w-0"><span className="block font-semibold">{what} didn't load</span><span className="mt-0.5 block text-sm text-muted-foreground">{/^Your/.test(what) && "Nothing is lost. "}Check your connection and try again.</span></p>
      <Button variant="outline" onClick={again} disabled={busy}>{busy && <Loader2 className="animate-spin" />}Try again</Button>
    </div>
  );
}
