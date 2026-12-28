import * as React from "react";
import { cn } from "@/lib/utils";
import { normalizeRarity, rarityFrameStyle, type RarityTier } from "@/lib/rarity";

interface Props {
  src: string;
  alt: string;
  rarity?: string | RarityTier | null;
  /** Tailwind size override; defaults to full-width square */
  className?: string;
  /** Disable rarity frame entirely (e.g. tiny avatars) */
  unframed?: boolean;
}

/** A square spider photo, shown as taken. Epic and Legendary spiders get a coloured edge. */
const SpiderPhoto: React.FC<Props> = ({
  src,
  alt,
  rarity,
  className,
  unframed,
}) => {
  const tier = normalizeRarity(rarity as string | null | undefined);
  return (
    <div
      className={cn(
        "spider-photo",
        !unframed && (tier === "EPIC" || tier === "LEGENDARY") && "rarity-frame",
        className,
      )}
      style={unframed ? undefined : rarityFrameStyle(tier)}
    >
      <img src={src} alt={alt} loading="lazy" />
    </div>
  );
};

export default SpiderPhoto;