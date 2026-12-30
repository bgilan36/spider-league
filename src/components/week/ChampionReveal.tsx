import { useEffect } from "react";
import { motion } from "framer-motion";
import ShareButton from "@/components/share/ShareButton";
import type { ShareMoment } from "@/lib/share/moments";
import { CupLogo, CupTitle } from "@/components/brand/CupAward";
import LeagueBrand from "@/components/brand/LeagueBrand";
import PowerLabel from "@/components/visual/PowerLabel";
import StatBar, { type StatKey as BarKey } from "@/components/visual/StatBar";
import { splitSpecies } from "@/lib/species.js";
import { cn } from "@/lib/utils";
import { useConfetti } from "@/hooks/useConfetti";
import type { CupResult } from "@/lib/cupAward";
import type { Participant } from "@/lib/tournament";

const BARS: [BarKey, string][] = [["hp", "hit_points"], ["damage", "damage"], ["speed", "speed"], ["defense", "defense"], ["venom", "venom"], ["webcraft", "webcraft"]];

interface Props {
  champion: Participant;
  /** The verified result. Without it this is shown as an ordinary win, with no gold. */
  result: CupResult | null;
  /** Used when there's no verified result, such as "Winner, week of Oct 12". */
  title: string;
  recap: string | null;
  share?: ShareMoment | null;
}

/** The winner of a finished tournament. */
export default function ChampionReveal({ champion, result, title, recap, share }: Props) {
  const { fireConfetti } = useConfetti();
  const crowned = !!result;
  useEffect(() => {
    if (!crowned) return;
    const t = setTimeout(() => fireConfetti("champion"), 1100);
    return () => clearTimeout(t);
  }, [champion.id, crowned, fireConfetti]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
      aria-label={`${champion.name} ${crowned ? "is the Cup champion" : "won"}`}
      className="overflow-hidden rounded-2xl bg-card md:grid md:grid-cols-2"
    >
      {champion.image_url ? <img src={champion.image_url} alt={champion.name} className="aspect-square h-full w-full object-cover" /> : <div className="grid aspect-[2/1] w-full place-items-center bg-secondary md:aspect-auto"><LeagueBrand layout="symbol" width={128} decorative /></div>}
      <div className="flex flex-col p-6 sm:p-8">
        {result ? (
          <>
            <CupLogo result={result} width={248} className="w-[12.5rem] sm:w-[15.5rem]" />
            <CupTitle result={result} short className="mt-7" />
          </>
        ) : <p className="font-semibold text-muted-foreground">{title}</p>}
        <h2 className={cn("font-display break-words text-4xl font-extrabold leading-[1.05] sm:text-5xl", result ? "mt-1" : "mt-5")}>{champion.name}</h2>
        <p className="mt-2 text-muted-foreground">{champion.is_wild ? "A wild challenger" : splitSpecies(champion.species).common}{champion.owner_name ? `, caught by ${champion.owner_name}` : ""}</p>
        <PowerLabel value={champion.power} size="lg" className="mt-5" />
        <div className="mt-6 space-y-3">{BARS.map(([stat, key]) => <StatBar key={key} stat={stat} value={champion.stats?.[key] ?? 0} />)}</div>
        {recap && <p className="mt-6 leading-relaxed text-foreground/85">{recap}</p>}
        {share && <ShareButton className="mt-6 self-start" moment={share} />}
      </div>
    </motion.section>
  );
}
