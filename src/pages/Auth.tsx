import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useLocation, useNavigate } from "react-router-dom";
import SignInForm, { AUTH_TEXT, type AuthMode } from "@/components/auth/SignInForm";
import LeagueBrand from "@/components/brand/LeagueBrand";
import { useAuth } from "@/auth/AuthProvider";
import { rememberPlace, takePlace } from "@/lib/afterLogin";

/** Log in, sign up or get back in. Whoever sent them here can say which, and where they should end up. */
export default function Auth() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const asked = useLocation().state as { mode?: AuthMode; next?: string } | null;
  const [mode, setMode] = useState<AuthMode>(asked?.mode ?? "login");
  const [title, text] = AUTH_TEXT[mode];

  // Kept outside the page, because Google and Discord leave the site and come back to Home.
  useEffect(() => { if (asked?.next) rememberPlace(asked.next); }, [asked?.next]);
  useEffect(() => { if (!loading && user) navigate(takePlace() ?? "/", { replace: true }); }, [user, loading, navigate]);

  return (
    <div className="mx-auto max-w-md px-6 py-10 sm:py-14">
      <Helmet>
        <title>{`${title} | Spider League`}</title>
        <meta name="description" content="Log in to Spider League to upload spiders and enter the weekly Cup." />
        <meta name="robots" content="noindex" />
      </Helmet>
      <Link to="/" aria-label="Spider League home" className="mx-auto mb-10 block w-fit rounded-lg">
        <LeagueBrand layout="display" width={228} decorative />
      </Link>
      <h1 className="font-display text-center text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>
      <p className="mb-8 mt-3 text-center text-muted-foreground">{text}</p>
      <SignInForm mode={mode} onModeChange={setMode} />
      <p className="mt-8 text-center text-sm text-muted-foreground"><Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">How we handle your information</Link></p>
    </div>
  );
}
