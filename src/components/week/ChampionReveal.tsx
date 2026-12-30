import { useEffect } from "react";
import { motion } from "framer-motion";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CupCrest } from "@/components/brand/CupAward";
import LeagueBrand from "@/components/brand/LeagueBrand";
import PowerLabel from "@/components/visual/PowerLabel";
import StatBar, { type StatKey as BarKey } from "@/components/visual/StatBar";
import { splitSpecies } from "@/lib/species.js";
import { useConfetti } from "@/hooks/useConfetti";
import type { CupResult } from "@/lib/cupAward";
import { cupWeekLabel, type Participant } from "@/lib/tournament";

const BARS: [BarKey, string][] = [["hp", "hit_points"], ["damage", "damage"], ["speed", "speed"], ["defense", "defense"], ["venom", "venom"], ["webcraft", "webcraft"]];

interface Props {
  champion: Participant;
  /** The verified result. Without it this is shown as an ordinary win, with no gold. */
  result: CupResult | null;
  /** Used when there's no verified result, such as "Winner, week of Oct 12". */
  title: string;
  recap: string | null;
  onShare?: () => void;
}

/** The winner of a finished tournament. */
export default function ChampionReveal({ champion, result, title, recap, onShare }: Props) {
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
          <div className="flex items-center gap-6 sm:gap-7">
            <CupCrest result={result} width={112} className="w-24 sm:w-28" />
            <p className="min-w-0"><span className="font-display block text-2xl font-extrabold leading-tight text-champion">Cup champion</span><span className="mt-1 block text-muted-foreground">Spider Cup, <span className="whitespace-nowrap">{cupWeekLabel(result.week)}</span></span></p>
          </div>
        ) : <p className="font-semibold text-muted-foreground">{title}</p>}
        <h2 className="font-display mt-5 break-words text-4xl font-extrabold leading-[1.05] sm:text-5xl">{champion.name}</h2>
        <p className="mt-2 text-muted-foreground">{champion.is_wild ? "A wild challenger" : splitSpecies(champion.species).common}{champion.owner_name ? `, caught by ${champion.owner_name}` : ""}</p>
        <PowerLabel value={champion.power} size="lg" className="mt-5" />
        <div className="mt-6 space-y-3">{BARS.map(([stat, key]) => <StatBar key={key} stat={stat} value={champion.stats?.[key] ?? 0} />)}</div>
        {recap && <p className="mt-6 leading-relaxed text-foreground/85">{recap}</p>}
        {onShare && <Button className="mt-6 self-start" variant="outline" onClick={onShare}><Share2 />Share</Button>}
      </div>
    </motion.section>
  );
}
