import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import PageMeta from "@/components/PageMeta";
import SiteFooter from "@/components/SiteFooter";
import { Page } from "@/components/ui/page";

const UPDATED = "December 31, 2026", EMAIL = "hello@spiderleague.app";
const mail = <a href={`mailto:${EMAIL}`} className="font-medium text-primary underline-offset-4 hover:underline">{EMAIL}</a>;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-10"><h2 className="font-display text-2xl font-extrabold leading-tight">{title}</h2><div className="mt-3 space-y-3 leading-relaxed">{children}</div></section>;
}
function Terms({ items }: { items: [string, ReactNode][] }) {
  return <dl className="divide-y divide-border border-y border-border">{items.map(([k, v]) => <div key={k} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6"><dt className="font-semibold">{k}</dt><dd className="text-muted-foreground">{v}</dd></div>)}</dl>;
}

/** What the site keeps and who sees it. Change this page whenever that changes. */
export default function Privacy() {
  return (
    <>
      <PageMeta title="Privacy" path="/privacy" description="What Spider League keeps about you, who can see it, and how to have it deleted." />
      <Page narrow>
        <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">Privacy</h1>
        <p className="mt-2 text-muted-foreground">Last updated {UPDATED}</p>
        <p className="mt-6 text-lg leading-relaxed">Spider League keeps what it needs to run the game. There are no ads, and we don't sell your information or share it with anyone who does.</p>

        <Section title="What we keep">
          <Terms items={[
            ["Your account", "Your email address, display name and profile picture. If you log in with Google or Discord, they send us your name, email address and picture."],
            ["Your spiders", "The photos you add, the names you give them, what we think they are, and how they do in matches."],
            ["Where you found them", "Only if you choose to add it. Your device moves the spot by up to 0.6 miles before sending it, so we never receive the exact place. Phones can also hide a location inside a photo, and we remove that from the file."],
            ["What you write", "Chat messages, posts, your bio and any feedback you send."],
            ["Your visits", "The pages you open, the site or link you came from, whether you're on a phone or a computer, and a random number that tells one browser from another. If you're logged in, visits are linked to your account."],
          ]} />
        </Section>

        <Section title="What other people can see">
          <p>Your display name, picture, bio, spiders and match results are public, and so is anything you post. Your email address isn't.</p>
          <p>If you add a place, your spider's page names the town or area, and the finds map shows a blurred spot. You can take your finds off the map in your profile settings.</p>
        </Section>

        <Section title="Who helps us run the site">
          <p>These companies handle some of your information for us, and only to do the job listed here.</p>
          <Terms items={[
            ["Supabase", "Stores accounts, photos and game records."],
            ["Lovable", "Hosts the site and counts visits."],
            ["Google", "Runs our spider identification. Some photos also go to Google's Gemini for a second opinion. Google also provides the site's fonts, and sign-in if you choose it."],
            ["Discord", "Sign-in, if you choose it."],
            ["Resend", "Delivers our email."],
            ["OpenStreetMap and OpenFreeMap", "Turn a blurred spot into a place name, and draw the map."],
          ]} />
          <p>They keep their own short-term server logs, which can include your IP address. We'd share information beyond this only if the law required it.</p>
        </Section>

        <Section title="Your choices">
          <p><b>Email.</b> We send one a week, on Sundays, and the odd one about a big change. Each has a link that stops them, and you can switch them off in your profile settings. If you forget your password, we email you a link when you ask for one.</p>
          <p><b>Being counted.</b> If your browser sends the Global Privacy Control signal, we don't give it a number or link the pages you open to your account.</p>
          <p><b>Getting a copy.</b> Open your picture at the top of any page, choose Settings, and select Download my data.</p>
          <p><b>Deleting everything.</b> You can <Link to="/delete-account" className="font-medium text-primary underline-offset-4 hover:underline">delete your account</Link> yourself at any time. Your photos, spiders, messages, visits and email address go straight away. Past Cups keep their results, but your spiders in them become unnamed wild ones.</p>
          <p><b>If you can't log in,</b> or something we have is wrong, write to {mail} from the address on your account. We'll sort it out within 30 days.</p>
          <p>We keep your information for as long as you have an account. Visits by people who aren't logged in only carry a random number. We keep those for longer, so that we can compare one season with another.</p>
        </Section>

        <Section title="Cookies">
          <p>We don't use advertising cookies. Your browser stores a few things so the site works: that you're logged in, which results you've watched, and the random number for counting visits. Clearing your browser's site data removes them.</p>
        </Section>

        <Section title="Children">
          <p>Accounts are for people 13 and older. Younger spider hunters are welcome to play with a parent, on the parent's account. If you think a child under 13 has made an account, write to us and we'll delete it.</p>
        </Section>

        <Section title="Changes and questions">
          <p>When this page changes, we'll update the date at the top. If it changes how your information is used, we'll say so on the site before it takes effect.</p>
          <p>Questions go to {mail}. <Link to="/" className="font-medium text-primary underline-offset-4 hover:underline">Back to Spider League</Link></p>
        </Section>
      </Page>
      <SiteFooter />
    </>
  );
}
