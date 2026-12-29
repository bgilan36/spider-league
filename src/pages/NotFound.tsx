import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";

export default function NotFound() {
  return (
    <Page className="max-w-xl py-20 text-center sm:py-28">
      <Helmet><title>Page not found | Spider League</title><meta name="robots" content="noindex" /></Helmet>
      <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Nothing on this web</h1>
      <p className="mt-3 text-muted-foreground">We couldn't find that page. The link may be old or mistyped.</p>
      <Button asChild className="mt-7"><Link to="/">Go to Spider League</Link></Button>
    </Page>
  );
}
