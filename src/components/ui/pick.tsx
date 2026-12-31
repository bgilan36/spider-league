import type { ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** The phone's or browser's own list, in the site's clothes. */
export default function Pick({ className, children, value, onPick, ...select }: Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & { value: string; onPick: (value: string) => void; children: ReactNode }) {
  return (
    <span className={cn("relative block min-w-0", className)}>
      <select {...select} value={value} onChange={(e) => onPick(e.target.value)} className="h-11 w-full appearance-none truncate rounded-lg border border-input bg-background pl-3.5 pr-10 text-base md:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{children}</select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}
