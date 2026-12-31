import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** A player's name. Everywhere it appears, it opens their page. */
export default function ClickableUsername({ userId, displayName, className }: { userId: string; displayName: string | null | undefined; className?: string; /** Only used by retired pages. */ variant?: string; size?: string }) {
  return <Link to={`/collection/${userId}`} state={{ playerName: displayName }} className={cn("rounded font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>{displayName || "A player"}</Link>;
}
