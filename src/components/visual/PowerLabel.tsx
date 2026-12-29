import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";

interface Props {
  value: number | string;
  /** Visual size */
  size?: "sm" | "md" | "lg" | "xl";
  /** Hide the "Power" word, show only "⚡ 404" */
  iconOnly?: boolean;
  className?: string;
}

const SIZES: Record<NonNullable<Props["size"]>, string> = { sm: "text-base", md: "text-lg", lg: "text-3xl", xl: "text-5xl" };

/** Power, in scoreboard numerals. The one way Power is shown. */
const PowerLabel: React.FC<Props> = ({ value, size = "md", iconOnly = false, className }) => (
  <TooltipProvider delayDuration={250}>
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("inline-flex items-baseline gap-1.5 leading-none", className)} aria-label={`Power ${value}`}>
          <span className={cn("font-score font-bold text-foreground", SIZES[size])}>{value}</span>
          {!iconOnly && <span className="text-xs text-muted-foreground">Power</span>}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs text-sm leading-relaxed">
        Power adds up a spider's six attributes. Higher is stronger, but any round can go either way.
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
);

export default PowerLabel;
