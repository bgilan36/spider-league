import { Link } from "react-router-dom";
import { ArrowRight, Camera, ChevronDown, Fingerprint, Trophy, ScanLine, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import PastChampions from "@/components/week/PastChampions";
import LiveBracketPreview from "@/components/week/LiveBracketPreview";
import { TOURNAMENT } from "@/lib/tournament";
import spiderVisual from "@/assets/share-spider-arena.jpg";

interface Props {
  onCreateAccount: () => void;
  onLogIn: () => void;
  onDemo: () => void;
  loading: boolean;
}

export default function VisitorLanding({ onCreateAccount, onLogIn, onDemo, loading }: Props) {
  return (
    <div className="dark visitor-landing min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8 sm:py-5">
          <Link to="/" aria-label="Spider League home" className="flex items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring">
            <img src="/lovable-uploads/12c04e49-1f4c-4ed1-b840-514c07b83c24.png" alt="" className="h-9 w-9 object-contain" />
            <span className="text-base font-bold tracking-tight sm:text-xl">Spider League<span className="text-primary">.</span></span>
          </Link>
          <nav aria-label="Visitor navigation" className="flex items-center gap-1 sm:gap-5">
            <a href="#how-it-works" className="hidden rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:inline-flex">How it works</a>
            <Link to="/species" className="hidden text-sm text-muted-foreground hover:text-foreground md:inline-flex">Field guide</Link>
            <Button variant="ghost" onClick={onLogIn}>Log In</Button>
            <Button onClick={onCreateAccount} className="hidden sm:inline-flex">Create an Account</Button>
          </nav>
        </div>
      </header>

      <section aria-label="Welcome to Spider League" className="mx-auto grid max-w-6xl items-center gap-7 px-5 pb-10 pt-9 sm:gap-10 sm:px-8 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:py-20">
        <div className="min-w-0">
          <div className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Real spiders. A weekly showdown.
          </div>
          <h1 className="max-w-xl text-[clamp(2.6rem,6vw,4.6rem)] font-bold leading-[1.04] tracking-[-0.055em]">Your next champion<br className="hidden sm:block" /> is <span className="text-primary">out there.</span></h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">Turn a spider you spot into a contender. Photograph it, discover its strengths, and follow its journey through the weekly Spider Cup.</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={onCreateAccount} className="min-h-12 rounded-xl px-6">Create an Account <ArrowRight className="ml-2 h-4 w-4" /></Button>
            <Button size="lg" variant="outline" onClick={onLogIn} className="min-h-12 rounded-xl px-6">Log In</Button>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0" /> No catching or handling needed. Just a photo.</p>
        </div>

        <figure className="relative min-w-0 overflow-hidden rounded-2xl border border-border bg-card sm:rounded-3xl">
          <img src={spiderVisual} alt="A jumping spider with brilliant blue-green markings, ready for its close-up" className="aspect-[1.45] w-full object-cover object-right sm:aspect-[1.2]" fetchPriority="high" />
          <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-[10px] font-semibold uppercase tracking-widest sm:left-5 sm:top-5"><ScanLine className="h-3.5 w-3.5 text-primary" /> From discovery to contender</div>
          <figcaption className="flex items-center justify-between gap-3 border-t border-border bg-card px-4 py-4 sm:px-5">
            <div><p className="text-sm font-semibold">Small spider. Big possibility.</p><p className="mt-1 text-xs text-muted-foreground">Your camera is the starting line.</p></div>
            <Camera className="h-5 w-5 shrink-0 text-primary" />
          </figcaption>
        </figure>
      </section>

      <div className="border-y border-border/70 bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 py-4 text-xs font-medium text-muted-foreground sm:justify-between sm:px-8 sm:text-sm">
          <span className="flex items-center gap-2"><Fingerprint className="h-4 w-4 text-primary" /> Real spiders only!</span>
          <span className="flex items-center gap-2"><Trophy className="h-4 w-4 text-primary" /> A new Spider Cup every week</span>
          <a href="#how-it-works" className="flex items-center gap-2 rounded-md hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">Discover how it works <ChevronDown className="h-4 w-4" /></a>
        </div>
      </div>

      <section id="how-it-works" aria-labelledby="how-title" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-14 sm:px-8 sm:py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">The world is your field</p>
        <h2 id="how-title" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">One photo. A whole new game.</h2>
        <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">A little curiosity during the week. A bracket to follow on Sunday. Here’s how your discovery becomes part of Spider League.</p>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {[
            { icon: Camera, title: "Spot it. Snap it.", body: "Find a spider in your everyday world and upload a clear photo. Keep your distance and leave it where you found it." },
            { icon: ScanLine, title: "Meet your contender.", body: `AI helps identify your spider and gives it a profile with power and attributes. Review your saved lineup: up to ${TOURNAMENT.MAX_ENTRIES_PER_USER} eligible catches, not a checklist to fill.` },
            { icon: Trophy, title: "Follow the Sunday showdown.", body: `Entries lock ${TOURNAMENT.LOCK_LABEL}. Real contenders face off in a simulated bracket. Watch the results unfold and discover the champion.` },
          ].map(({ icon: Icon, title, body }, i) => (
            <article key={title} className="rounded-2xl border border-border bg-card p-6 sm:p-7">
              <div className="flex items-center justify-between"><Icon className="h-6 w-6 text-primary" /><span className="font-mono text-xs text-muted-foreground">0{i + 1}</span></div>
              <h3 className="mt-7 text-xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
        <p className="mt-5 text-sm text-muted-foreground">One eligible spider is enough to participate. The Cup runs when at least two real contenders enter. All matchups are simulated; real spiders never fight.</p>
      </section>

      <section aria-labelledby="cup-title" className="border-y border-border bg-card/40">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">The weekly main event</p><h2 id="cup-title" className="mt-3 text-3xl font-bold tracking-tight">A tiny contender.<br />A tournament-sized story.</h2><p className="mt-4 text-muted-foreground leading-relaxed">Preview the field as new spiders enter. Then come back for the twists, upsets, and final reveal. Every week is a fresh chance to find a champion.</p><p className="mt-5 text-sm font-medium">Locks {TOURNAMENT.LOCK_LABEL}</p></div>
          <div className="min-w-0"><LiveBracketPreview compact /></div>
        </div>
      </section>

      <section aria-label="Past Spider Cup champions" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16"><PastChampions /></section>

      <section className="mx-auto max-w-6xl px-5 pb-14 sm:px-8 sm:pb-20">
        <div className="rounded-3xl border border-primary/25 bg-primary/5 px-6 py-10 text-center sm:py-14">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Make your next discovery count.</h2>
          <p className="mx-auto mt-4 max-w-md leading-relaxed text-muted-foreground">There could be a contender in your garden, on your walk, or just outside your door.</p>
          <Button size="lg" className="mt-7 rounded-xl" onClick={onCreateAccount}>Create an Account <ArrowRight className="ml-2 h-4 w-4" /></Button>
          <div className="mt-3"><Button variant="link" className="text-muted-foreground" onClick={onDemo} disabled={loading}>Explore a demo first</Button></div>
        </div>
      </section>
      <footer className="border-t border-border"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-7 text-xs text-muted-foreground sm:px-8"><p>© {new Date().getFullYear()} Spider League · Catch all week. Compete every Sunday.</p><Link to="/species" className="hover:text-foreground">Explore the spider field guide <ArrowRight className="ml-1 inline h-3 w-3" /></Link></div></footer>
    </div>
  );
}