import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import SmallPhoto from "@/components/visual/SmallPhoto";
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
          <SmallPhoto src={spider.image_url} alt="" loading="lazy" className={cn("aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none", muted && "grayscale")} />
          {tag && <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium">{tag}</span>}
        </div>
        {/* The name has the full width, so it's rarely cut short. */}
        <h3 className="mt-3 line-clamp-2 break-words font-semibold leading-snug group-hover:underline">{spider.nickname}</h3>
        <SpeciesName species={spider.species} scientific={false} className="mt-0.5 block truncate text-sm" />
        <div className="mt-2 flex items-center justify-between gap-2">
          <RarityBadge rarity={spider.rarity} />
          <span className="flex items-center gap-3"><AttributeShape spider={spider} className="hidden h-6 lg:flex" /><span className="font-score text-xl font-bold leading-none" aria-label={`Power ${spider.power_score}`}>{spider.power_score}</span></span>
        </div>
      </Link>
      {footer}
    </article>
  );
}
export const TILE_GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4";

/** The same shape as the tiles, so nothing moves when they arrive. */
export function TileSkeletons({ label, count = 8 }: { label: string; count?: number }) {
  return (
    <div className={TILE_GRID} role="status" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden className="animate-pulse">
          <div className="aspect-square rounded-xl bg-card" />
          <div className="mt-3 h-5 w-3/4 rounded bg-card" /><div className="mt-1.5 h-4 w-1/2 rounded bg-card" /><div className="mt-2.5 h-6 w-20 rounded-full bg-card" />
        </div>
      ))}
    </div>
  );
}
