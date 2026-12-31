import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/ui/page";

export default function NotFound() {
  return (
    <>
      <Helmet><title>Page not found | Spider League</title><meta name="robots" content="noindex" /></Helmet>
      <StatusPage title="Nothing on this web" action={<Button asChild><Link to="/">Go to Spider League</Link></Button>}>We couldn't find that page. The link may be old or mistyped.</StatusPage>
    </>
  );
}
