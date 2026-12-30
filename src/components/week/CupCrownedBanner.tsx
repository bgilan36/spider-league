import { Link } from "react-router-dom";
import { CupCrest, CupTitle } from "@/components/brand/CupAward";
import type { WeekCup } from "@/hooks/useWeekCup";
import { splitSpecies } from "@/lib/species.js";

/** Who won the Cup in the week on screen. The rankings below are a separate thing. */
export default function CupCrownedBanner({ cup: { weekId, result, winner } }: { cup: WeekCup }) {
  return (
    <Link to={`/week/${weekId}`} className="mb-4 flex items-center gap-5 rounded-xl bg-card p-5 transition-colors hover:bg-accent sm:gap-6 sm:p-6">
      <CupCrest result={result} width={88} className="w-[4.5rem] sm:w-[5.5rem]" />
      <span className="min-w-0 flex-1">
        <CupTitle result={result} />
        <span className="font-display mt-1 block break-words text-2xl font-extrabold leading-tight sm:text-3xl">{winner.name}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{splitSpecies(winner.species).common}{winner.owner_name ? `, caught by ${winner.owner_name}` : ""}</span>
      </span>
      {winner.image_url && <img src={winner.image_url} alt="" loading="lazy" className="hidden h-24 w-24 shrink-0 rounded-lg object-cover sm:block" />}
    </Link>
  );
}
