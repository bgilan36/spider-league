import { Link } from "react-router-dom";
import { PICKS, PicksWaiting, SpiderPick } from "@/components/climb/SpiderPick";
import { Button } from "@/components/ui/button";
import SectionHeading from "@/components/ui/section-heading";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { useLenders, useMyClimbers } from "@/hooks/useClimb";
import { readBest } from "@/lib/climb/save";
import { cn } from "@/lib/utils";

/** On the front page: three spiders, one tap from a fight. */
export function PlayNow() {
  const { lenders, isError } = useLenders();
  if (isError || lenders?.length === 0) return null;
  return (
    <section id="play" aria-labelledby="play-title" className="scroll-mt-6">
      <h2 id="play-title" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">Pick one and play</h2>
      <p className="mb-6 mt-3 max-w-[52ch] leading-relaxed text-muted-foreground">These are real spiders that players photographed. Borrow one for the Climb, and see how many others it can beat.</p>
      {lenders ? <ul className={PICKS}>{lenders.map((s) => <SpiderPick key={s.id} spider={s} action={<Button asChild className="w-full"><Link to={`/climb?with=${s.id}`} aria-label={`Climb with ${s.nickname}`}>Climb</Link></Button>} />)}</ul> : <PicksWaiting />}
    </section>
  );
}

/** On a player's home page. Someone who hasn't caught anything yet gets it in place of sparring, with their starter. */
export function ClimbCard({ starterOnly }: { starterOnly?: boolean }) {
  const { mine, waiting } = useMyClimbers();
  const { lenders } = useLenders();
  const best = readBest(), starter = starterOnly ? mine[0] : undefined;
  const faces = (starter ? [starter] : mine.length ? mine : lenders ?? []).slice(0, 3);
  return (
    <section aria-labelledby="climb-title">
      <SectionHeading id="climb-title" title="The Climb" hint="As many times as you like, every day." action={best > 0 ? <span className="text-right text-sm text-muted-foreground"><span className="font-score block text-2xl font-bold leading-none text-foreground">{best}</span>your best</span> : undefined} />
      <div className="flex flex-col gap-4 rounded-2xl bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-5">
        <div className={cn("flex min-w-0 gap-4 sm:items-center", faces.length > 1 ? "flex-col sm:flex-row" : "items-start")}>
          {waiting && !faces.length ? <span aria-hidden className="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-secondary/60" /> : <div className={cn("shrink-0", faces.length > 1 ? "grid grid-cols-3 gap-2 sm:flex sm:-space-x-4 sm:gap-0" : "")}>{faces.map((s) => <SmallPhoto key={s.id} src={s.image_url} alt="" loading="lazy" className={cn("rounded-xl border-card object-cover sm:h-16 sm:w-16 sm:border-2", faces.length > 1 ? "aspect-[4/3] w-full" : "h-20 w-20")} />)}</div>}
          <p className="min-w-0 leading-relaxed"><span className="block font-semibold">{starter ? `${starter.nickname} is ready to climb` : "How many can you beat in a row?"}</span><span className="text-sm text-muted-foreground">{starter ? "Starters can't enter the Cup, but they can fight here. Pick an upgrade after every win." : "Each one is tougher than the last, and every win earns an upgrade. It doesn't use up your spars."}</span></p>
        </div>
        <Button asChild size="lg" className="shrink-0"><Link to={starter ? `/climb?with=${starter.id}` : "/climb"}>{starter ? `Climb with ${starter.nickname}` : "Start a climb"}</Link></Button>
      </div>
    </section>
  );
}
