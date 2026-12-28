import * as React from "react";
import { cn } from "@/lib/utils";
import { rarityMeta } from "@/lib/rarity";
import RarityDistributionTooltip from "@/components/RarityDistributionTooltip";

interface Props {
  rarity?: string | null;
  className?: string;
}

/** Rarity as a coloured dot and a word. The dot is never the only signal. */
const RarityBadge: React.FC<Props> = ({ rarity, className }) => {
  const meta = rarityMeta(rarity);
  return (
    <RarityDistributionTooltip rarity={rarity}>
      <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full bg-secondary px-2.5 py-1 text-xs font-medium leading-none text-foreground", className)}>
        <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", meta.bg)} />
        {meta.label}
      </span>
    </RarityDistributionTooltip>
  );
};

export default RarityBadge;
