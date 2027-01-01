import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Camera } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import PageMeta from "@/components/PageMeta";
import JoinCard from "@/components/share/JoinCard";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";
import { SPARRING, TOURNAMENT } from "@/lib/tournament";

const LINK = "font-medium text-primary underline-offset-4 hover:underline";
const LATE_NIGHT = "https://www.youtube.com/watch?v=J5VrBpJTR_Q";
/** Written for Pacific time, not the reader's own. Crawlers read this page too, and theirs would be wrong for everyone else. */
const LOCK = `Sunday at ${TOURNAMENT.LOCK_HOUR - 12} pm Pacific time`;

const RULES: [string, string][] = [
  ["Real spiders only.", "Insects don't count. Neither does a harvestman, the daddy longlegs with one round body and no web."],
  ["Find it yourself.", "Indoors and outdoors both count. Pet shops, zoos and photos off the internet don't."],
  ["Take a photo, then leave it alone.", "Stay back and zoom in. You never need to touch or catch a spider."],
  ["Everyone uses the same identifier.", "Two apps can give one spider two different answers, and then nobody agrees on the score."],
  ["Agree on the score before you start.", "Highest Power is the simplest. If you'd rather crown the most dangerous spider, compare Venom."],
  ["The commissioner decides.", "Pick one person to settle arguments and hand out suspensions."],
];
const START: [string, ReactNode][] = [
  ["Start a group chat.", "Five or six friends is plenty. Choose your commissioner and agree on the rules above."],
  ["Post every spider you find.", <>Run each photo through the <Link to="/identify" className={LINK}>spider identifier</Link> and share what it says. It's free, it works in your browser, and you can try it without an account.</>],
  ["Battle.", `Once you each have a free account and a spider you've photographed, open a friend's spider and spar against it. You take turns attacking and defending with dice until one spider runs out of HP. Everyone gets ${SPARRING.PER_DAY} matches a day.`],
  ["Settle it on Sunday.", "Your spiders all go into the same Spider Cup, so you'll see whose goes furthest."],
];
const CUP: [string, string][] = [
  ["Who's in", `Your ${TOURNAMENT.MAX_ENTRIES_PER_USER} strongest catches of the week enter on their own, and you can change which ones. If you haven't found a new spider, one of your older ones can go in at ${Math.round(TOURNAMENT.VETERAN_MULTIPLIER * 100)}% of its strength.`],
  ["When", `Entries lock ${LOCK}. The bracket plays out right after.`],
  ["Each match", "Best of three dice fights. The stronger spider is favored, but it can lose."],
  ["Afterward", "Open any match to see every roll and why it was won."],
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-12"><h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{title}</h2>{children}</section>;
}
function Numbered({ items }: { items: [string, ReactNode][] }) {
  return (
    <ol className="mt-5 divide-y divide-border border-y border-border">
      {items.map(([lead, rest], i) => (
        <li key={lead} className="grid grid-cols-[2.25rem_1fr] py-4">
          <span className="font-score text-xl font-bold leading-snug text-primary">{i + 1}</span>
          <div><h3 className="font-semibold">{lead}</h3><p className="mt-1 leading-relaxed text-muted-foreground">{rest}</p></div>
        </li>
      ))}
    </ol>
  );
}
function Question({ q, children }: { q: string; children: ReactNode }) {
  return <div className="py-5"><h3 className="font-semibold">{q}</h3><p className="mt-1.5 leading-relaxed text-muted-foreground">{children}</p></div>;
}

/** For someone who has heard of Spider League and wants to play. Everything here has to match what the game really does. */
export default function Rules() {
  const { user } = useAuth();
  return (
    <>
      <PageMeta plainTitle title="Spider League rules: how to play and start one with friends" path="/rules" description="The rules of Spider League, how to start one with friends in a group chat, and how the free weekly Spider Cup works. Nothing to download." />
      <Page narrow>
        <h1 className="font-display text-4xl font-extrabold leading-[1.05] sm:text-5xl">Spider League rules</h1>
        <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-foreground/85">Find a real spider, photograph it, and see if it beats your friends' spiders. All you need is a phone. It's free, and there's nothing to download.</p>
        <Button asChild size="lg" className="mt-6"><Link to={user ? "/upload" : "/identify"}><Camera /> Identify a spider</Link></Button>

        <Section title="The rules">
          <p className="mt-3 leading-relaxed">There's no official rulebook. These are the ones we'd start with, and your group can change them.</p>
          <Numbered items={RULES} />
        </Section>

        <Section title="How to start one with friends">
          <Numbered items={START} />
          <p className="mt-4 leading-relaxed text-muted-foreground">The site doesn't have private leagues right now, so keep your standings in the group chat.</p>
        </Section>

        <Section title="How the Spider Cup works">
          <p className="mt-3 leading-relaxed">It's one tournament for everyone who plays, every week.</p>
          <dl className="mt-5 divide-y divide-border border-y border-border">
            {CUP.map(([k, v]) => <div key={k} className="grid gap-1 py-4 sm:grid-cols-[8rem_1fr] sm:gap-6"><dt className="font-semibold">{k}</dt><dd className="leading-relaxed text-muted-foreground">{v}</dd></div>)}
          </dl>
        </Section>

        <Section title="Questions">
          <div className="mt-3 divide-y divide-border">
            <Question q="Is Spider League free?">Yes. You can tip us if you like, but nothing in the game costs money.</Question>
            <Question q="Can I play without a spider?">You can play <Link to="/demo" className={LINK}>the demo</Link>. Borrow a real spider and win three quick matches in a row for the Demo Cup. You don't need an account. The Spider Cup itself takes a spider you photographed.</Question>
            <Question q="Is there a Spider League app?">You're looking at it. It runs in your browser on iPhone, Android or a computer, so there's nothing to download. Apps with similar names in the App Store and Google Play are made by other people.</Question>
            <Question q="Where did Spider League come from?">Comedian Tim Robinson told Late Night with Seth Meyers in 2025 that he and his friends text each other photos of spiders they find and compare how powerful they are. <a href={LATE_NIGHT} target="_blank" rel="noreferrer" className={LINK}>Watch them explain it</a>. This site is a separate game with no connection to them or the show.</Question>
          </div>
        </Section>

        <div className="mt-10 empty:hidden"><JoinCard title="Ready to play?" /></div>
      </Page>
      <SiteFooter />
    </>
  );
}
