import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Camera } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import CreateAccountLink from "@/components/auth/CreateAccountLink";
import PageMeta from "@/components/PageMeta";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";
import { useToast } from "@/components/ui/use-toast";
import { buildGuide } from "@/lib/spiderDex/guide";
import { speciesPath } from "@/lib/spiderDex/speciesUrl";
import { useLeagueCatches } from "@/lib/spiderDex/useCatches";
import { useSpeciesLibrary } from "@/lib/spiderDex/useSpeciesReference";
import { track } from "@/lib/track";

const H2 = "font-display text-2xl font-extrabold leading-tight";
const TIPS = [
  ["Stay back and zoom in.", "You never need to touch or catch it."],
  ["Get the whole spider in.", "All eight legs, seen from above, tell us the most."],
  ["Find some light.", "Daylight, or a flashlight held to one side, beats a flash straight on."],
  ["Take a second photo of its web.", "The shape of the web often settles which family it belongs to."],
];

/** For someone with a spider in front of them and a question. They can try it before making an account. */
export default function IdentifySpider() {
  const { user, signInAsDemo } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const { data: library } = useSpeciesLibrary();
  const { data: catches } = useLeagueCatches();
  const often = useMemo(() => buildGuide(library ?? [], catches ?? []).entries.filter((e) => e.catches.length).sort((a, b) => b.catches.length - a.catches.length).slice(0, 8), [library, catches]);

  const tryIt = async () => {
    setBusy(true);
    track("identify_page_try");
    const { error } = await signInAsDemo();
    setBusy(false);
    if (error) { toast({ title: "That didn't start", description: "Check your connection and try again.", variant: "destructive" }); return; }
    navigate("/upload");
  };

  return (
    <>
      <Page className="max-w-4xl">
        <PageMeta title="What spider is this? Free spider identifier, no app needed" path="/identify" description="Upload a photo and find out what spider it is, whether it bites and where it lives. Free in your browser, with no app to download and no account needed to try it." />
        <h1 className="font-display text-4xl font-extrabold leading-[1.05] sm:text-5xl">What spider is this?</h1>
        <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-foreground/85">Upload a photo and we'll tell you the species, or the closest we can honestly get. It's free and works right here in your browser{user ? "." : ", so there's no app to download. You can try it without an account."}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {user
            ? <Button asChild size="lg"><Link to="/upload"><Camera /> Identify a photo</Link></Button>
            : <><Button size="lg" onClick={tryIt} disabled={busy}><Camera /> Identify a photo</Button><CreateAccountLink size="lg" variant="outline" next="/upload" /></>}
        </div>

        <div className="mt-14 grid gap-12 md:grid-cols-2">
          <section>
            <h2 className={H2}>Take a photo that can be identified</h2>
            <ol className="mt-4 space-y-4">{TIPS.map(([lead, rest], i) => <li key={lead} className="grid grid-cols-[2rem_1fr]"><span className="font-score text-xl font-bold leading-snug text-primary">{i + 1}</span><p className="leading-relaxed"><span className="font-semibold">{lead}</span> {rest}</p></li>)}</ol>
          </section>
          <div className="space-y-10">
            <section><h2 className={H2}>How sure is the answer?</h2><p className="mt-3 leading-relaxed">We name an exact species only when the photo supports it. When it doesn't, we give the genus or family instead, because many spiders can't be told apart without a microscope.</p></section>
            <section><h2 className={H2}>If you've been bitten</h2><p className="mt-3 leading-relaxed">Don't wait for a photo result. In the US, call Poison Control at <a href="tel:18002221222" className="font-medium text-primary hover:underline">1-800-222-1222</a>. If you have trouble breathing, severe pain or swelling that spreads, call 911.</p></section>
          </div>
        </div>

        {often.length >= 4 && (
          <section className="mt-14" aria-labelledby="often-title">
            <h2 id="often-title" className={H2}>The spiders our players find most</h2>
            <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {often.map((e) => <li key={e.slug}><Link to={speciesPath(e.species!.common_name)} className="group block"><img src={e.catches[0].image_url} alt={`${e.name} photographed by a player`} loading="lazy" className="aspect-square w-full rounded-xl object-cover" /><span className="mt-2 block text-sm font-semibold leading-snug group-hover:underline">{e.name}</span></Link></li>)}
            </ul>
            <Link to="/species" className="mt-6 inline-block font-medium text-primary hover:underline">See all {library?.length ?? ""} species in the field guide</Link>
          </section>
        )}

        <section className="mt-14 rounded-2xl bg-card p-6 sm:p-8">
          <h2 className={H2}>What is Spider League?</h2>
          <p className="mt-3 max-w-[65ch] leading-relaxed">A free game about real spiders. Each one you photograph gets six attributes based on how its species really lives, and goes into the Spider Cup, a tournament that runs every Sunday. The spiders themselves are never caught or harmed.</p>
          <Link to="/" className="mt-3 inline-block font-medium text-primary hover:underline">How a week works</Link>
        </section>
      </Page>
      <SiteFooter />
    </>
  );
}
