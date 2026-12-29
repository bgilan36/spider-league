import { useEffect } from "react";
import { motion } from "framer-motion";
import { Crown, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import PowerLabel from "@/components/visual/PowerLabel";
import StatBar, { type StatKey as BarKey } from "@/components/visual/StatBar";
import { splitSpecies } from "@/lib/species.js";
import { useConfetti } from "@/hooks/useConfetti";
import type { Participant } from "@/lib/tournament";

const BARS: [BarKey, string][] = [["hp", "hit_points"], ["damage", "damage"], ["speed", "speed"], ["defense", "defense"], ["venom", "venom"], ["webcraft", "webcraft"]];

interface Props {
  champion: Participant;
  title: string;
  recap: string | null;
  onShare?: () => void;
  /** "full" = cinematic reveal (results pages). "compact" = quiet one-line banner (home). */
  variant?: "full" | "compact";
}

export default function ChampionReveal({ champion, title, recap, onShare, variant = "full" }: Props) {
  const { fireConfetti } = useConfetti();
  useEffect(() => {
    if (variant !== "full") return;
    const t = setTimeout(() => fireConfetti("victory"), 1100);
    return () => clearTimeout(t);
  }, [champion.id, fireConfetti, variant]);

  if (variant === "compact") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="flex items-center gap-3 rounded-xl border border-champion/25 bg-champion/5 p-3"
      >
        {champion.image_url ? (
          <img
            src={champion.image_url}
            alt={champion.name}
            className="h-12 w-12 shrink-0 rounded-lg object-cover"
            loading="lazy"
          />
        ) : (
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-muted text-xl"></div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-champion">
            <Crown className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{title}</span>
          </div>
          <div className="truncate text-sm font-semibold">{champion.name}</div>
          <div className="truncate text-xs text-muted-foreground">
            {splitSpecies(champion.species).common}
            {champion.owner_name ? `, ${champion.owner_name}` : ""}
          </div>
        </div>
        {onShare && (
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={onShare} aria-label="Share champion">
            <Share2 className="h-4 w-4" />
          </Button>
        )}
      </motion.div>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
      aria-label={`${champion.name} is the champion`}
      className="overflow-hidden rounded-2xl bg-card ring-2 ring-champion md:grid md:grid-cols-2"
    >
      {champion.image_url ? <img src={champion.image_url} alt={champion.name} className="aspect-square h-full w-full object-cover" /> : <div className="grid aspect-[2/1] w-full place-items-center bg-secondary md:aspect-auto"><Crown className="h-20 w-20 text-champion" /></div>}
      <div className="flex flex-col p-6 sm:p-8">
        <p className="flex items-center gap-2 font-semibold text-champion"><Crown className="h-5 w-5" aria-hidden />{title}</p>
        <h2 className="font-display mt-2 break-words text-3xl font-extrabold leading-tight sm:text-4xl">{champion.name}</h2>
        <p className="mt-1.5 text-muted-foreground">{champion.is_wild ? "A wild challenger" : splitSpecies(champion.species).common}{champion.owner_name ? `, caught by ${champion.owner_name}` : ""}</p>
        <PowerLabel value={champion.power} size="lg" className="mt-5" />
        <div className="mt-6 space-y-3">{BARS.map(([stat, key]) => <StatBar key={key} stat={stat} value={champion.stats?.[key] ?? 0} />)}</div>
        {recap && <p className="mt-6 leading-relaxed text-foreground/85">{recap}</p>}
        {onShare && <Button className="mt-6 self-start" variant="outline" onClick={onShare}><Share2 />Share</Button>}
      </div>
    </motion.section>
  );
}
