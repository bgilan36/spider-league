import type { ReactNode } from "react";
import SmallPhoto from "@/components/visual/SmallPhoto";
import SpeciesName from "@/components/visual/SpeciesName";
import type { ClimbSpider } from "@/lib/climb/climb";
import { styleOf } from "@/lib/climb/lenders";

/** One spider that's ready to climb. `action` is its button. */
export function SpiderPick({ spider: s, action }: { spider: ClimbSpider; action: ReactNode }) {
  return (
    <li className="flex min-w-0 gap-3.5 rounded-2xl bg-card p-3 sm:flex-col sm:gap-0 sm:p-4">
      <SmallPhoto src={s.image_url} alt="" className="aspect-square w-28 shrink-0 self-start rounded-xl object-cover sm:aspect-[5/4] sm:w-full" />
      <div className="flex min-w-0 flex-1 flex-col sm:mt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="truncate text-lg font-semibold leading-snug">{s.nickname}</h3>
          <span className="font-score text-xl font-bold" aria-label={`${s.power_score} Power`}>{s.power_score}</span>
        </div>
        <SpeciesName species={s.species} scientific={false} className="block truncate text-sm" />
        <p className="mt-1 text-sm text-muted-foreground">{styleOf(s)}</p>
        <div className="mt-auto pt-2.5 sm:pt-4">{action}</div>
      </div>
    </li>
  );
}
export const PICKS = "grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-5";
export const PicksWaiting = () => <ul aria-hidden className={PICKS}>{[0, 1, 2].map((i) => <li key={i} className="h-[8.5rem] animate-pulse rounded-2xl bg-card sm:h-[24rem]" />)}</ul>;
