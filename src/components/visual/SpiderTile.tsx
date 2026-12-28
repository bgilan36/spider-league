import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import RarityBadge from "@/components/visual/RarityBadge";
import SpeciesName from "@/components/visual/SpeciesName";
import { cn } from "@/lib/utils";

export interface TileSpider {
  id: string; nickname: string; species: string; image_url: string; rarity: string; power_score: number;
  hit_points: number; damage: number; speed: number; defense: number; venom: number; webcraft: number;
}

const PARTS = [["HP", "hit_points", "hp"], ["Damage", "damage", "damage"], ["Speed", "speed", "speed"], ["Defense", "defense", "defense"], ["Venom", "venom", "venom"], ["Webcraft", "webcraft", "webcraft"]] as const;

/** Six thin columns: the shape of a spider's strengths at a glance. */
export function AttributeShape({ spider, className }: { spider: TileSpider; className?: string }) {
  return (
    <span role="img" aria-label={PARTS.map(([n, k]) => `${n} ${spider[k]}`).join(", ")} className={cn("flex h-8 items-end gap-1", className)}>
      {PARTS.map(([, k, color]) => (
        <span key={k} className="relative h-full w-1.5 overflow-hidden rounded-sm bg-secondary">
          <span className="absolute inset-x-0 bottom-0 rounded-sm" style={{ height: `${Math.max(4, spider[k])}%`, background: `hsl(var(--stat-${color}))` }} />
        </span>
      ))}
    </span>
  );
}

export default function SpiderTile({ spider, tag, footer, muted }: { spider: TileSpider; tag?: ReactNode; footer?: ReactNode; muted?: boolean }) {
  return (
    <article className="min-w-0">
      <Link to={`/spiders/${spider.id}`} className="group block">
        <div className="relative overflow-hidden rounded-xl bg-secondary">
          <img src={spider.image_url} alt="" loading="lazy" className={cn("aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none", muted && "grayscale")} />
          {tag && <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium">{tag}</span>}
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <h3 className="truncate font-semibold group-hover:underline">{spider.nickname}</h3>
          <span className="font-score shrink-0 text-xl font-bold leading-none" aria-label={`Power ${spider.power_score}`}>{spider.power_score}</span>
        </div>
        <SpeciesName species={spider.species} scientific={false} className="mt-0.5 block truncate text-sm" />
        <div className="mt-2.5 flex items-end justify-between gap-2"><RarityBadge rarity={spider.rarity} /><AttributeShape spider={spider} /></div>
      </Link>
      {footer}
    </article>
  );
}
export const TILE_GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4";
