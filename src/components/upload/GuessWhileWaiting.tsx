import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { GUESSES, NO_IDEA, type Guess } from "@/components/upload/guesses";

export interface WaitProgress { clues: string[]; tieBreak: boolean }

/** One fact at a time, changing every few seconds. */
export function WaitingFacts({ facts }: { facts: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    const t = window.setInterval(() => setI((v) => (v + 1) % facts.length), 5500);
    return () => window.clearInterval(t);
  }, [facts]);
  return <p key={i} className="animate-fade-in leading-relaxed" aria-live="off">{facts[i % facts.length]}</p>;
}

/** Something to do while the models look: guess first, then see what the first check noticed. */
export default function GuessWhileWaiting({ guess, onGuess, progress }: { guess: Guess | null; onGuess: (g: Guess) => void; progress: WaitProgress }) {
  const status = progress.tieBreak ? "Our two checks disagree, so we're taking a third look." : progress.clues.length ? "First check done. One more to be sure." : "Checking your photo. Most take about 10 seconds.";
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold leading-tight">{!guess ? "What's your guess?" : guess.name ? `You say ${guess.name.toLowerCase()}` : "Let's find out"}</h1>
      <p role="status" className="mt-2 flex items-start gap-2 text-muted-foreground"><Loader2 className="mt-1 h-4 w-4 shrink-0 animate-spin" aria-hidden />{status}</p>

      {!guess ? (
        <>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:gap-3">
            {GUESSES.map((g) => (
              <button key={g.id} type="button" onClick={() => onGuess(g)} className="rounded-xl bg-card px-3.5 py-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4">
                <span className="block font-semibold leading-snug">{g.name}</span>
                <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{g.cue}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => onGuess(NO_IDEA)} className="mt-2 rounded-md py-2 text-sm font-medium text-primary hover:underline">No idea, just tell me</button>
        </>
      ) : (
        <div className="mt-5 min-h-[6.5rem] rounded-xl bg-card p-5"><p className="mb-1.5 text-sm font-medium text-muted-foreground">Did you know?</p><WaitingFacts facts={guess.facts} /></div>
      )}

      {progress.clues.length > 0 && (
        <div className="mt-6 animate-fade-in">
          <h2 className="font-semibold">What we've spotted so far</h2>
          <ul className="mt-2 space-y-1.5">{progress.clues.map((c) => <li key={c} className="flex items-start gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-success" aria-hidden />{c}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
