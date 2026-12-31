import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import SignInForm, { type AuthMode } from "@/components/auth/SignInForm";
import { useToast } from "@/components/ui/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import LeagueBrand from "@/components/brand/LeagueBrand";

const PENDING_INVITE_KEY = "pendingPrivateLeagueInvite";

const Auth = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [mode, setMode] = useState<AuthMode>("login");

  useEffect(() => {
    if (!loading && user) {
      const pendingToken = sessionStorage.getItem(PENDING_INVITE_KEY);
      if (pendingToken) {
        supabase.rpc("claim_private_league_invite" as any, { token: pendingToken } as any).then(({ data, error }: any) => {
          sessionStorage.removeItem(PENDING_INVITE_KEY);
          if (error || data?.success === false) {
            toast({ title: "Could not join pod", description: error?.message || data?.error, variant: "destructive" });
            navigate("/", { replace: true });
            return;
          }
          toast({ title: "You joined the league", description: data?.league_name });
          navigate(`/leagues/${data.league_id}`, { replace: true });
        });
        return;
      }
      navigate("/", { replace: true });
    }
  }, [user, loading, navigate, toast]);

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Log in | Spider League</title>
        <meta name="description" content="Log in to Spider League to upload spiders and enter the weekly Cup." />
        <meta name="robots" content="noindex" />
      </Helmet>
      <main className="mx-auto max-w-md px-6 py-10 sm:py-14">
        <Link to="/" aria-label="Spider League home" className="mx-auto mb-10 block w-fit rounded-lg">
          <LeagueBrand layout="display" width={228} decorative />
        </Link>
        <h1 className="font-display text-center text-3xl font-extrabold leading-tight sm:text-4xl">{mode === "login" ? "Log in" : "Join the league"}</h1>
        <p className="mb-8 mt-3 text-center text-muted-foreground">Photograph real spiders, find out what they are and enter them in the Spider Cup every Sunday.</p>
        <SignInForm mode={mode} onModeChange={setMode} />
        <p className="mt-8 text-center text-sm text-muted-foreground"><Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">How we handle your information</Link></p>
      </main>
    </div>
  );
};

export default Auth;
