import { useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Fingerprint, Loader2 } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import PasswordInput from "./PasswordInput";
import { PROVIDER_NAME, ProviderMark, useSignInOptions, type ProviderId } from "./providers";

export type AuthMode = "signup" | "login" | "reset" | "mailed";
/** The title and first line of each, wherever the form is shown. */
export const AUTH_TEXT: Record<AuthMode, [string, string]> = {
  signup: ["Create an account", "Your first spider could be in Sunday's Cup."],
  login: ["Log in", "Welcome back."],
  reset: ["Forgot your password?", "We'll email you a link to choose a new one."],
  mailed: ["Check your email", "The link works once, for an hour."],
};

/** "Keep me logged in" is a date for 30 days, or a flag that ends with this tab. */
export function remember(on: boolean) {
  if (on) { localStorage.setItem("rememberMe", Date.now().toString()); return; }
  sessionStorage.setItem("tempSession", "true");
  localStorage.removeItem("rememberMe");
}
const HAS_ACCOUNT = "That email already has an account.";
export const plain = (message: string) =>
  /invalid login credentials/i.test(message) ? "That email and password don't match. If you joined with Google, use that instead."
  : /already.*registered/i.test(message) ? HAS_ACCOUNT
  : /password should be/i.test(message) ? `${message.replace(/\.$/, "")}.`
  : /rate limit|too many/i.test(message) ? "Too many tries. Wait a minute and try again."
  : /failed to fetch|network|load failed/i.test(message) ? "We couldn't reach the league. Check your connection and try again."
  : message;

/** Every way in, used by the home page dialog and the sign-in page. */
export default function SignInForm({ mode, onModeChange }: { mode: AuthMode; onModeChange: (mode: AuthMode) => void }) {
  const { signIn, signUp, signInWith } = useAuth();
  const { toast } = useToast();
  const { providers, passkeys } = useSignInOptions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const joining = mode === "signup", [main, ...others] = providers;

  const attempt = async (what: string, run: () => Promise<{ error: { message: string } | null }>) => {
    setBusy(what); setError("");
    try {
      const { error } = await run();
      if (error) setError(plain(error.message));
      return !error;
    } catch (e) { setError(plain((e as Error).message || "That didn't work. Try again.")); return false; } finally { setBusy(null); }
  };
  const provider = (id: ProviderId) => attempt(id, () => { remember(true); return signInWith(id); });
  const passkey = () => attempt("passkey", async () => {
    remember(true);
    const { error } = await supabase.auth.signInWithPasskey();
    // Closing the prompt isn't a failure worth a message.
    return { error: error && !/abort|cancel|not ?allowed/i.test(`${(error as { code?: string }).code} ${error.message}`) ? { message: "That passkey didn't work here. Try another way in." } : null };
  });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await attempt("email", () => (joining ? signUp(email, password) : signIn(email, password)));
    if (!ok) return;
    remember(joining || keep);
    toast({ title: joining ? "Your account is ready" : "Welcome back" });
  };

  const go = (to: AuthMode) => { setError(""); onModeChange(to); };
  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await attempt("link", async () => {
      const { error } = await supabase.functions.invoke("password-reset", { body: { email } });
      if (!error) return { error: null };
      const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
      return { error: { message: details?.error ?? "We couldn't send the email just now. Check your connection and try again." } };
    });
    if (ok) go("mailed");
  };

  const quiet = "rounded-md py-2 text-sm font-medium text-primary hover:underline";
  if (mode === "mailed") {
    return (
      <div className="space-y-5" role="status">
        <p className="text-center leading-relaxed">If <span className="break-words font-semibold">{email}</span> has an account, it'll be there in a minute or two.</p>
        <p className="text-center text-sm text-muted-foreground">Nothing yet? Look in spam. If you joined with Google, you don't have a password, so go back and use Google.</p>
        <Button type="button" variant="outline" size="lg" className="w-full" onClick={() => go("login")}>Back to log in</Button>
      </div>
    );
  }
  if (mode === "reset") {
    return (
      <form onSubmit={sendLink} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={!!busy}>{busy && <Loader2 className="animate-spin" />}Email me a link</Button>
        <div className="text-center"><button type="button" className={quiet} onClick={() => go("login")}>Back to log in</button></div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        {main && <Button type="button" variant="outline" size="lg" className={cn("w-full", main === "google" && "google-account-button")} disabled={!!busy} onClick={() => provider(main)}>{busy === main ? <Loader2 className="animate-spin" /> : <ProviderMark id={main} />}Continue with {PROVIDER_NAME[main]}</Button>}
        {others.length > 0 && (
          <div className="flex gap-3">
            {others.map((id) => <Button key={id} type="button" variant="outline" className="min-w-0 flex-1 px-3" aria-label={`Continue with ${PROVIDER_NAME[id]}`} disabled={!!busy} onClick={() => provider(id)}>{busy === id ? <Loader2 className="animate-spin" /> : <ProviderMark id={id} />}{PROVIDER_NAME[id]}</Button>)}
          </div>
        )}
        {passkeys && !joining && <Button type="button" variant="outline" className="w-full" disabled={!!busy} onClick={passkey}>{busy === "passkey" ? <Loader2 className="animate-spin" /> : <Fingerprint />}Use a passkey</Button>}
      </div>

      <p className="flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or use your email</p>

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" autoComplete={joining ? "new-password" : "current-password"} minLength={joining ? 6 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
          {joining && <p className="text-sm text-muted-foreground">At least 6 characters.</p>}
        </div>
        {!joining && (
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <div className="flex items-center gap-2.5"><Checkbox id="keep-in" checked={keep} onCheckedChange={(v) => setKeep(v === true)} /><Label htmlFor="keep-in" className="cursor-pointer py-2 font-normal">Keep me logged in</Label></div>
            <button type="button" className={quiet} onClick={() => go("reset")}>Forgot your password?</button>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}{error === HAS_ACCOUNT && <> <button type="button" className="-my-2 py-2 font-medium text-primary hover:underline" onClick={() => go("login")}>Log in with it</button></>}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={!!busy}>{busy === "email" && <Loader2 className="animate-spin" />}{joining ? "Create an account" : "Log in"}</Button>
      </form>
      <div className="text-center"><button type="button" className={quiet} onClick={() => go(joining ? "login" : "signup")}>{joining ? "Already have an account? Log in" : "New here? Create an account"}</button></div>
    </div>
  );
}
