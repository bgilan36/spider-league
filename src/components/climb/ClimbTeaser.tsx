import { Link } from "react-router-dom";
import { PICKS, PicksWaiting, SpiderPick } from "@/components/climb/SpiderPick";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/ui/section-heading";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { useLenders, useMyClimbers } from "@/hooks/useClimb";
import { readCups } from "@/lib/climb/save";
import { cn } from "@/lib/utils";

/** On the front page: the demo, with three spiders one tap from a match. */
export function PlayNow() {
  const { lenders, isError } = useLenders();
  if (isError || lenders?.length === 0) return null;
  return (
    <section id="play" aria-labelledby="play-title" className="scroll-mt-6">
      <h2 id="play-title" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">Try the demo tournament</h2>
      <p className="mb-6 mt-3 max-w-[52ch] leading-relaxed text-muted-foreground">Borrow a real spider that another player photographed. Win three quick matches in a row, and the Demo Cup is yours.</p>
      {lenders ? <ul className={PICKS}>{lenders.map((s) => <SpiderPick key={s.id} spider={s} action={<Button asChild className="w-full"><Link to={`/demo?with=${s.id}`} aria-label={`Play the demo with ${s.nickname}`}>Play</Link></Button>} />)}</ul> : <PicksWaiting />}
    </section>
  );
}

/** On a player's home page. Someone who hasn't caught anything yet gets it in place of sparring, with their starter. */
export function ClimbCard({ starterOnly }: { starterOnly?: boolean }) {
  const { mine, waiting } = useMyClimbers();
  const { lenders } = useLenders();
  const cups = readCups(), starter = starterOnly ? mine[0] : undefined;
  const faces = (starter ? [starter] : mine.length ? mine : lenders ?? []).slice(0, 3);
  return (
    <section aria-labelledby="climb-title">
      <SectionHeading id="climb-title" title="Demo tournament" hint="Just for practice. It doesn't count toward the Spider Cup." action={cups > 0 ? <span className="text-right text-sm text-muted-foreground"><span className="font-score block text-2xl font-bold leading-none text-foreground">{cups}</span>{cups === 1 ? "Demo Cup" : "Demo Cups"}</span> : undefined} />
      <div className="flex flex-col gap-4 rounded-2xl bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-5">
        <div className={cn("flex min-w-0 gap-4 sm:items-center", faces.length > 1 ? "flex-col sm:flex-row" : "items-start")}>
          {waiting && !faces.length ? <span aria-hidden className="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-secondary/60" /> : <div className={cn("shrink-0", faces.length > 1 ? "grid grid-cols-3 gap-2 sm:flex sm:-space-x-4 sm:gap-0" : "")}>{faces.map((s) => <SmallPhoto key={s.id} src={s.image_url} alt="" loading="lazy" className={cn("rounded-xl border-card object-cover sm:h-16 sm:w-16 sm:border-2", faces.length > 1 ? "aspect-[4/3] w-full" : "h-20 w-20")} />)}</div>}
          <p className="min-w-0 leading-relaxed"><span className="block font-semibold">{starter ? `Can ${starter.nickname} win the Demo Cup?` : "Can you win three in a row?"}</span><span className="text-sm text-muted-foreground">{starter ? "Starters can't enter the Spider Cup, but they can play here. It takes three quick wins in a row." : "Three quick matches, each tougher than the last. Win them all for the Demo Cup. It doesn't use up your spars."}</span></p>
        </div>
        <Button asChild size="lg" className="shrink-0"><Link to={starter ? `/demo?with=${starter.id}` : "/demo"}>{starter ? `Play with ${starter.nickname}` : "Play the demo"}</Link></Button>
      </div>
    </section>
  );
}
