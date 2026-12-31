import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import DownloadMyData from "@/components/profile/DownloadMyData";
import PageMeta from "@/components/PageMeta";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Page, PageTitle } from "@/components/ui/page";
import { supabase } from "@/integrations/supabase/client";
import { myData } from "@/lib/myData";

const EMAIL = "hello@spiderleague.app";
const mail = <a href={`mailto:${EMAIL}`} className="font-medium text-primary underline-offset-4 hover:underline">{EMAIL}</a>;

/** Works logged out too, so there's one address to give anyone who asks, and one the app stores will accept. */
export default function DeleteAccount() {
  const { user, loading, isDemo } = useAuth();
  const client = useQueryClient();
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<"idle" | "working" | "done">("idle");
  const [error, setError] = useState("");

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("working"); setError("");
    try {
      await myData("delete", { confirm: "DELETE" });
      setState("done");
      // The account is gone, so there's nothing to tell the server: just forget everything on this device.
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      try { localStorage.clear(); sessionStorage.clear(); } catch { /* nothing to clear */ }
      client.clear();
      window.scrollTo(0, 0);
    } catch (err) {
      setState("idle"); setError((err as Error).message);
    }
  };

  return (
    <>
      <PageMeta title="Delete your account" path="/delete-account" description="Delete your Spider League account and everything in it." />
      <Page narrow>
        {state === "done" ? (
          <div role="status">
            <PageTitle title="Your account is deleted">Your photos, spiders, messages and email address are gone. You won't hear from us again.</PageTitle>
            <Button asChild><Link to="/">Go to the home page</Link></Button>
          </div>
        ) : (
          <>
            <PageTitle title="Delete your account">This deletes your account and everything in it, straight away. It can't be undone.</PageTitle>
            <ul className="list-disc space-y-2 pl-5 leading-relaxed marker:text-muted-foreground">
              <li>Your spiders and every photo you've added, including any that another player won from you in an old battle.</li>
              <li>Your name, picture, email address, messages, trophies, matches and visits.</li>
              <li>Past Cups keep their results, but your spiders in them become unnamed wild ones.</li>
            </ul>
            {loading ? null : user && !isDemo ? (
              <>
                <section aria-labelledby="copy-title" className="mt-10 border-t border-border pt-8">
                  <h2 id="copy-title" className="text-lg font-semibold">Want a copy first?</h2>
                  <p className="mt-1 text-muted-foreground">One file with everything we keep about you, including links to your photos. The links stop working once the account is deleted, so save any photos you want.</p>
                  <DownloadMyData className="mt-4" />
                </section>
                <form onSubmit={remove} className="mt-8 border-t border-border pt-8">
                  <p className="text-muted-foreground">You're logged in as <b className="break-words text-foreground">{user.email}</b>.</p>
                  <Label htmlFor="confirm" className="mt-5 block">Type DELETE to confirm</Label>
                  <Input id="confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="mt-2 max-w-60" />
                  {error && <p role="alert" className="mt-3 text-sm font-medium">{error}</p>}
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Button type="submit" variant="destructive" disabled={typed.trim().toUpperCase() !== "DELETE" || state === "working"}>{state === "working" && <Loader2 className="animate-spin" />}{state === "working" ? "Deleting" : "Delete my account"}</Button>
                    <Button asChild variant="outline"><Link to="/">Keep my account</Link></Button>
                  </div>
                </form>
              </>
            ) : (
              <section className="mt-10 border-t border-border pt-8">
                <p>{isDemo ? "You're in the demo, which has nothing of yours in it. To delete a real account, leave the demo and log in." : "Log in to the account you want to delete. Then open your picture at the top right, choose Settings, and select Delete my account."}</p>
                {!isDemo && <Button asChild className="mt-5"><Link to="/auth" state={{ next: "/delete-account" }}>Log in</Link></Button>}
                <p className="mt-6 text-muted-foreground">Can't log in? Write to {mail} from the address on the account and we'll delete it for you.</p>
              </section>
            )}
          </>
        )}
      </Page>
      <SiteFooter />
    </>
  );
}
