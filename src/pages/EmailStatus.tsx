import { Helmet } from "react-helmet-async";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";

const TEXT: Record<string, [string, string]> = {
  weekly_results: ["No more Sunday results", "You won't get results by email. They're always here on the site."],
  friday_nudge: ["No more Friday reminders", "We won't remind you on Fridays. Entries still lock every Sunday at 5 pm Pacific."],
  all: ["You're off the list", "Spider League won't email you again."],
  invalid: ["That link didn't work", "You can still turn emails off from your profile when you're signed in."],
};

/** Where unsubscribe links land. */
export default function EmailStatus() {
  const [params] = useSearchParams();
  const [title, body] = TEXT[params.get("off") ?? ""] ?? TEXT.invalid;
  return (
    <Page className="max-w-xl py-20 text-center sm:py-28">
      <Helmet><title>Email | Spider League</title><meta name="robots" content="noindex" /></Helmet>
      <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{title}</h1>
      <p className="mt-3 text-muted-foreground">{body} {params.get("off") !== "invalid" && "Changed your mind? Turn it back on in your profile."}</p>
      <Button asChild className="mt-7"><Link to="/">Go to Spider League</Link></Button>
    </Page>
  );
}
