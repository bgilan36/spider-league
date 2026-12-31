import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/ui/page";

const TEXT: Record<string, [string, string]> = {
  weekly_results: ["No more Sunday emails", "The Cup still runs every Sunday, and you can watch it here on the site."],
  friday_nudge: ["No more Friday reminders", "We've stopped sending those to everyone."],
  all: ["You're off the list", "Spider League won't email you again."],
  invalid: ["That link didn't work", "You can still turn emails off in your profile once you're logged in."],
};

/** The link at the bottom of our emails: ?stop=<which>&t=<their own code>. Turns that email off, then shows the page below. */
function Stopping({ which, code }: { which: string; code: string }) {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const stop = useCallback(async () => {
    setFailed(false);
    const real = ["all", "weekly_results", "friday_nudge"].includes(which) && /^[0-9a-f-]{36}$/i.test(code);
    const { data, error } = real ? await supabase.rpc("unsubscribe_email", { p_token: code, p_kind: which }) : { data: null, error: null };
    if (error) { setFailed(true); return; }
    navigate(`/email?off=${(data as { ok?: boolean } | null)?.ok ? which : "invalid"}`, { replace: true });
  }, [which, code, navigate]);
  useEffect(() => { void stop(); }, [stop]);
  return (
    <>
      <Helmet><title>Email | Spider League</title><meta name="robots" content="noindex" /></Helmet>
      {failed ? <StatusPage title="You're still on the list" action={<Button onClick={() => void stop()}>Try again</Button>}>We couldn't reach Spider League just now. Try again in a moment.</StatusPage> : <StatusPage title="Turning it off…" />}
    </>
  );
}

/** Where unsubscribe links land. */
export default function EmailStatus() {
  const [params] = useSearchParams();
  if (params.has("stop")) return <Stopping which={params.get("stop")!} code={params.get("t") ?? ""} />;
  const [title, body] = TEXT[params.get("off") ?? ""] ?? TEXT.invalid;
  return (
    <>
      <Helmet><title>Email | Spider League</title><meta name="robots" content="noindex" /></Helmet>
      <StatusPage title={title} action={<Button asChild><Link to="/">Go to Spider League</Link></Button>}>{body} {params.get("off") !== "invalid" && "Changed your mind? Turn it back on in your profile."}</StatusPage>
    </>
  );
}
