import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** A bin that asks once before it deletes. Always visible, so it works without a mouse. */
export default function ConfirmDelete({ what, onDelete, className }: { /** "message", "reply". */ what: string; onDelete: () => void; className?: string }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => { if (!asking) return; const t = setTimeout(() => setAsking(false), 4000); return () => clearTimeout(t); }, [asking]);
  const base = "shrink-0 rounded-md text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return asking
    ? <button type="button" autoFocus onClick={onDelete} onBlur={() => setAsking(false)} className={cn(base, "min-h-8 px-2 font-semibold text-destructive hover:bg-destructive/10", className)}>Delete it?</button>
    : <button type="button" onClick={() => setAsking(true)} aria-label={`Delete this ${what}`} className={cn(base, "grid h-8 w-8 place-items-center text-muted-foreground hover:bg-accent hover:text-foreground", className)}><Trash2 className="h-4 w-4" /></button>;
}
