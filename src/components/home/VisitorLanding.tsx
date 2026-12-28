import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import PastChampions from "@/components/week/PastChampions";
import LiveBracketPreview from "@/components/week/LiveBracketPreview";
import NewCatches from "@/components/home/NewCatches";
import SiteFooter from "@/components/SiteFooter";
import { TOURNAMENT } from "@/lib/tournament";
import spiderVisual from "@/assets/share-spider-arena.jpg";

interface Props {
  onCreateAccount: () => void;
  onLogIn: () => void;
  onDemo: () => void;
  loading: boolean;
}

const STEPS = [
  ["Photograph a spider", "Any real spider, anywhere. Keep your distance, take a clear photo and leave it where it was."],
  ["See what you've got", "We identify the species and give it six attributes based on how that spider really lives: how it hunts, how it's built, what its web is like."],
  ["Spar during the week", "Match it against other players' spiders. Win, and it gets a little stronger before Sunday."],
  ["Watch the Cup on Sunday", `Entries lock ${TOURNAMENT.LOCK_LABEL.replace("5pm PT", "5 pm Pacific")}. The bracket plays out round by round until one spider is left.`],
];

export default function VisitorLanding({ onCreateAccount, onLogIn, onDemo, loading }: Props) {
  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <header className="absolute inset-x-0 top-0 z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link to="/" aria-label="Spider League home" className="flex items-center gap-2.5 rounded-lg">
            <img src="/lovable-uploads/12c04e49-1f4c-4ed1-b840-514c07b83c24.png" alt="" className="h-9 w-9 object-contain" />
            <span className="font-display text-base font-bold sm:text-lg">Spider League</span>
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-3">
            <Button asChild variant="ghost" className="hidden sm:inline-flex"><Link to="/species">Field guide</Link></Button>
            <Button variant="ghost" onClick={onLogIn}>Log in</Button>
          </nav>
        </div>
      </header>

      <section aria-label="Welcome" className="relative isolate overflow-hidden bg-[hsl(224_40%_4%)]">
        <img src={spiderVisual} alt="A jumping spider facing the camera, its fangs a bright blue-green" fetchPriority="high" className="h-[23rem] w-full object-cover object-[78%_center] sm:absolute sm:inset-y-0 sm:right-0 sm:-z-10 sm:h-full sm:w-[72%] sm:object-right" />
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:flex sm:min-h-[40rem] sm:items-center sm:px-6 sm:py-28">
          <div className="max-w-[34rem]">
            <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.02] sm:text-6xl">Your next champion is out there</h1>
            <p className="mt-5 max-w-[30rem] text-lg leading-relaxed text-foreground/85">Photograph a real spider, find out what it is, and enter it in the Spider Cup. A new tournament every Sunday.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" onClick={onCreateAccount}>Create an account</Button>
              <Button size="lg" variant="outline" className="bg-background/70" onClick={onDemo} disabled={loading}>Try the demo</Button>
            </div>
            <p className="mt-5 text-sm text-foreground/70">Free to play. No catching or handling, just a photo.</p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:space-y-24 sm:px-6 sm:py-20">
        <section aria-labelledby="how-title" className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 id="how-title" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">How a week works</h2>
          <ol className="divide-y divide-border border-y border-border">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-x-4 py-6 sm:grid-cols-[3.5rem_13rem_1fr]">
                <span className="font-score text-3xl font-bold leading-none text-primary">{i + 1}</span>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="col-start-2 mt-1.5 leading-relaxed text-muted-foreground sm:col-start-3 sm:mt-0">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <PastChampions />
        <NewCatches />

        <section aria-label="This week's Cup" className="rounded-2xl bg-card p-5 sm:p-8"><LiveBracketPreview compact title="Entered this week" /></section>

        <section className="flex flex-col items-start justify-between gap-6 border-t border-border pt-12 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">There's one near you right now</h2>
            <p className="mt-3 max-w-[46ch] leading-relaxed text-muted-foreground">Under the porch light, in the garden, in the corner of the garage. One photo is enough to enter.</p>
          </div>
          <Button size="lg" onClick={onCreateAccount}>Create an account</Button>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}
