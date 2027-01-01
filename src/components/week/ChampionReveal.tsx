import { useEffect, useRef } from "react";
import CaughtBy from "@/components/CaughtBy";
import ShareButton from "@/components/share/ShareButton";
import type { ShareMoment } from "@/lib/share/moments";
import { CupLogo, CupTitle } from "@/components/brand/CupAward";
import LeagueBrand from "@/components/brand/LeagueBrand";
import PowerLabel from "@/components/visual/PowerLabel";
import StatBar, { type StatKey as BarKey } from "@/components/visual/StatBar";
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
  /** They've already had the confetti. */
  quiet?: boolean;
}

/** The winner of a finished tournament. */
export default function ChampionReveal({ champion, result, title, recap, share, quiet }: Props) {
  const { fireConfetti } = useConfetti();
  const crowned = !!result, cheer = crowned && !quiet;
  useEffect(() => {
    if (!cheer) return;
    const t = setTimeout(() => fireConfetti("champion"), 1100);
    return () => clearTimeout(t);
  }, [champion.id, cheer, fireConfetti]);

  // The bracket above was taller or shorter than this, so on a phone the name could land under the screen's edge.
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    if (quiet || window.innerWidth >= 768) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => top.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" }), 60);
    return () => clearTimeout(t);
  }, [champion.id, quiet]);

  return (
    <section
      ref={top}
      aria-label={`${champion.name} ${crowned ? "is the Cup champion" : "won"}`}
      className={cn("scroll-mt-24 overflow-hidden rounded-2xl bg-card md:grid md:grid-cols-2", !quiet && "animate-in fade-in slide-in-from-bottom-4 duration-700 motion-reduce:animate-none")}
    >
      {champion.image_url ? <img src={champion.image_url} alt={champion.name} className="aspect-[3/2] h-full w-full object-cover md:aspect-square" /> : <div className="grid aspect-[2/1] w-full place-items-center bg-secondary md:aspect-auto"><LeagueBrand layout="symbol" width={128} decorative /></div>}
      <div className="flex flex-col p-5 sm:p-8">
        {result ? (
          <>
            <CupLogo result={result} width={248} className="w-[8.5rem] sm:w-[15.5rem]" />
            <CupTitle result={result} short className="mt-4 sm:mt-7" />
          </>
        ) : <p className="font-semibold text-muted-foreground">{title}</p>}
        <h2 className={cn("font-display break-words text-4xl font-extrabold leading-[1.05] sm:text-5xl", result ? "mt-1" : "mt-5")}>{champion.name}</h2>
        <CaughtBy spider={champion} className="mt-2 text-muted-foreground" />
        <PowerLabel value={champion.power} size="lg" className="mt-5" />
        <div className="mt-6 space-y-3">{BARS.map(([stat, key]) => <StatBar key={key} stat={stat} value={champion.stats?.[key] ?? 0} />)}</div>
        {recap && <p className="mt-6 leading-relaxed text-foreground/85">{recap}</p>}
        {share && <ShareButton className="mt-6 self-start" moment={share} />}
      </div>
    </section>
  );
}
