import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Section title with an optional line of help and actions on the right. */
export default function SectionHeading({ title, hint, action, className, id }: { title: string; hint?: ReactNode; action?: ReactNode; className?: string; id?: string }) {
  return (
    <div className={cn("mb-4 flex min-h-11 items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 id={id} className="font-display text-xl font-bold leading-tight sm:text-2xl">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}
