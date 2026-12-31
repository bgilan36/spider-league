import { useEffect, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import PasswordInput from "@/components/auth/PasswordInput";
import { plain, remember } from "@/components/auth/SignInForm";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Page, StatusPage } from "@/components/ui/page";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const NO_ANSWER = "We couldn't reach the league. Check your connection and try again.";

/** Where the emailed link lands. The link is only used once they press the button, so a mail scanner can't spend it. */
export default function ResetPassword() {
  const { search, state } = useLocation(), linked = new URLSearchParams(search).get("t");
  const token = linked ?? (state as { t?: string } | null)?.t ?? "";
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [spent, setSpent] = useState(!token);
  const opened = useRef(false);
  // Out of the address bar straight away, so it isn't copied or counted with the page. A refresh still has it.
  useEffect(() => { if (linked) navigate("/reset-password", { replace: true, state: { t: linked } }); }, [linked, navigate]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      if (!opened.current) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: "recovery" });
        if (error) { if (error.name === "AuthRetryableFetchError" || !error.status) setError(NO_ANSWER); else setSpent(true); return; }
        opened.current = true;
        remember(true);
      }
      const { error } = await supabase.auth.updateUser({ password });
      // Choosing the one they already had is fine. They're in.
      if (error && !/different from the old/i.test(error.message)) { setError(plain(error.message)); return; }
      toast({ title: "Your new password is set", description: "You're logged in." });
      navigate("/", { replace: true });
    } catch { setError(NO_ANSWER); } finally { setBusy(false); }
  };

  const head = <Helmet><title>Choose a new password | Spider League</title><meta name="robots" content="noindex" /><meta name="referrer" content="no-referrer" /></Helmet>;
  if (spent) return <>{head}<StatusPage title="That link has run out" action={<Button asChild><Link to="/auth" state={{ mode: "reset" }}>Email me a new one</Link></Button>}>Each one works once, for an hour.</StatusPage></>;
  return (
    <Page className="max-w-md py-14 sm:py-20">
      {head}
      <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">Choose a new password</h1>
      <form onSubmit={save} className="mt-8 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="new-password">New password</Label>
          <PasswordInput id="new-password" autoComplete="new-password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
          <p className="text-sm text-muted-foreground">At least 6 characters.</p>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}Save and log in</Button>
      </form>
    </Page>
  );
}
