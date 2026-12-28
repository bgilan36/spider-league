import { rarityMeta } from "@/lib/rarity";
import { cn } from "@/lib/utils";
import { splitSpecies } from "@/lib/species.js";
import type { DexEntry } from "@/lib/spiderDex/useSpeciesProgress";

/** One dex spot: your best photo once caught, an outline and a hint until then. */
export default function SpeciesCard({ entry, onOpen }: { entry: DexEntry; onOpen?: () => void }) {
  const caught = entry.caught && entry.bestSpider;
  const name = entry.species ? entry.commonName : splitSpecies(entry.commonName).common;
  return (
    <button type="button" onClick={onOpen} className="group block min-w-0 self-start rounded-xl text-left">
      <div className={cn("relative aspect-square overflow-hidden rounded-xl", caught ? "bg-secondary" : "border border-border")}>
        {caught ? <img src={entry.bestSpider!.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none" /> : <SilhouetteArt />}
        {caught && entry.count > 1 && <span className="font-score absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-sm font-semibold leading-none">{entry.count} caught</span>}
      </div>
      <p className={cn("mt-2.5 text-sm font-semibold leading-snug group-hover:underline", !caught && "text-foreground/80")}>{name}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
        {caught ? <>Best <span className="font-score text-base font-semibold text-foreground">{entry.bestPower}</span></> : <><span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", rarityMeta(entry.species?.rarity).bg)} />{rarityMeta(entry.species?.rarity).label}</>}
      </p>
    </button>
  );
}

function SilhouetteArt() {
  // Generic spider silhouette — works for any uncaught entry.
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      className="absolute inset-0 h-full w-full text-muted-foreground opacity-30"
    >
      <g fill="currentColor">
        <ellipse cx="50" cy="55" rx="14" ry="11" />
        <circle cx="50" cy="43" r="6" />
        {[-1, 1].map((side) =>
          [0, 1, 2, 3].map((i) => {
            const baseY = 46 + i * 4;
            const angle = 12 + i * 9;
            const x2 = 50 + side * (28 + i * 4);
            const y2 = baseY + (i % 2 === 0 ? -10 : 12);
            return (
              <path
                key={`${side}-${i}`}
                d={`M50 ${baseY} Q ${50 + side * 18} ${baseY - angle} ${x2} ${y2}`}
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
              />
            );
          })
        )}
      </g>
    </svg>
  );
}