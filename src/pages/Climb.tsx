import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import ClimbGame from "@/components/climb/ClimbGame";
import DemoCup from "@/components/climb/DemoCup";
import { PICKS, PicksWaiting, SpiderPick } from "@/components/climb/SpiderPick";
import LoadFailed from "@/components/LoadFailed";
import PageMeta from "@/components/PageMeta";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Page, PageTitle } from "@/components/ui/page";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { useField, useLenders, useMyClimbers } from "@/hooks/useClimb";
import { CLIMB, type ClimbSpider, type Run } from "@/lib/climb/climb";
import { clearRun, readCups, readRun, type Whose } from "@/lib/climb/save";
import { isStarterSpider } from "@/lib/tournament";

const H2 = "font-display mb-4 text-2xl font-extrabold leading-tight", FIRST = 6;
interface Playing { me: ClimbSpider; whose: Whose; resume?: Run }

/** The demo tournament: pick a spider and win three matches in a row. Open to everyone, account or not. */
export default function Climb() {
  const { user, loading } = useAuth();
  const { mine, caught, waiting, signedIn } = useMyClimbers();
  const { lenders, isError, refetch } = useLenders();
  const field = useField();
  const [params, setParams] = useSearchParams();
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [round, setRound] = useState(0);
  const [all, setAll] = useState(false);
  const [asked, setAsked] = useState<string | null>(params.get("with"));
  // Both change while a game is open, and matter again once it's closed.
  const cups = useMemo(readCups, [playing]);  
  const kept = useMemo(() => readRun(), [playing, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = (next: Playing) => { setRound((r) => r + 1); setPlaying(next); };
  const whose = (s: ClimbSpider): Whose => (s.owner_id !== user?.id ? "borrowed" : isStarterSpider(s) ? "starter" : "own");

  // Someone who already chose a spider on the way here goes straight in.
  useEffect(() => {
    if (!asked || loading || waiting || !field.data || (!lenders && !isError)) return;
    const s = [...mine, ...(lenders ?? []), ...field.data].find((x) => x.id === asked);
    setAsked(null);
    setParams((p) => { p.delete("with"); return p; }, { replace: true });
    if (s) begin({ me: s, whose: whose(s) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, loading, waiting, field.data, lenders, isError, mine]);

  const go = (s: ClimbSpider) => <Button className="w-full" disabled={asked === s.id} onClick={() => (field.data ? begin({ me: s, whose: whose(s) }) : setAsked(s.id))} aria-label={`Play the demo with ${s.nickname}`}>{asked === s.id && <Loader2 className="animate-spin" />}Play</Button>;
  const failed = isError || field.isError;

  return (
    <>
      <Page>
        <PageMeta title="Play the Spider League demo" path="/demo" description="Borrow a real spider and win three quick matches in a row to take the Demo Cup. Free, in your browser, no account needed." />
        <PageTitle title="Demo tournament" action={cups > 0 ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><DemoCup className="h-12 w-12" /><span><span className="font-score mr-1.5 text-2xl font-extrabold leading-none text-foreground">{cups}</span>{cups === 1 ? "Demo Cup won" : "Demo Cups won"}</span></p> : undefined}>
          Win three quick matches in a row and the Demo Cup is yours. The real Spider Cup is every Sunday, for spiders people photograph themselves.
        </PageTitle>

        {failed ? <LoadFailed what="The demo" onRetry={() => { void refetch(); void field.refetch(); }} /> : (
          <div className="space-y-12">
            {kept && (
              <section aria-label="Demo in progress" className="flex flex-col gap-4 rounded-2xl border border-primary/50 bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <SmallPhoto src={kept.run.me.image_url} className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                  <p className="min-w-0 text-sm text-muted-foreground"><span className="block text-base font-semibold text-foreground">{kept.run.me.nickname} is still in it</span>{kept.run.beaten.length + 1 === CLIMB.MATCHES ? "In the final" : `Match ${kept.run.beaten.length + 1} of ${CLIMB.MATCHES}`}, with {kept.run.offer ? kept.run.hp : kept.run.fight.me.hp} HP left.</p>
                </div>
                <div className="flex gap-3"><Button variant="outline" onClick={() => { clearRun(); setRound((r) => r + 1); }}>Give up</Button><Button disabled={!field.data} onClick={() => begin({ me: kept.run.me, whose: kept.whose, resume: kept.run })}>Keep playing</Button></div>
              </section>
            )}
            {signedIn && (waiting ? <section><h2 className={H2}>Your spiders</h2><PicksWaiting /></section> : mine.length > 0 && (
              <section aria-labelledby="climb-mine">
                <h2 id="climb-mine" className={H2}>{caught ? "Your spiders" : "Your starter"}</h2>
                <ul className={PICKS}>{(all ? mine : mine.slice(0, FIRST)).map((s) => <SpiderPick key={s.id} spider={s} action={go(s)} />)}</ul>
                {!all && mine.length > FIRST && <Button variant="outline" className="mt-4" onClick={() => setAll(true)}>Show all {mine.length}</Button>}
              </section>
            ))}
            <section aria-labelledby="climb-borrow">
              <h2 id="climb-borrow" className={H2}>{signedIn ? "Or borrow one" : "Borrow a spider"}</h2>
              {lenders ? <ul className={PICKS}>{lenders.map((s) => <SpiderPick key={s.id} spider={s} action={go(s)} />)}</ul> : <PicksWaiting />}
              <p className="mt-4 max-w-[60ch] text-sm text-muted-foreground">All of them were photographed by players, and lending one doesn't change it. There are three new ones every day.</p>
            </section>
          </div>
        )}
      </Page>
      <SiteFooter />
      {playing && field.data && <ClimbGame key={round} me={playing.me} whose={playing.whose} resume={playing.resume} field={field.data} caught={caught} onClose={() => setPlaying(null)} />}
    </>
  );
}
