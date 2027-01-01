import { Suspense, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import PageMeta from "@/components/PageMeta";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import AuthDialog, { type AuthMode } from "@/components/home/AuthDialog";
import VisitorLanding from "@/components/home/VisitorLanding";
import { useToast } from "@/hooks/use-toast";
import { remember } from "@/components/auth/SignInForm";
import { rememberPlace } from "@/lib/afterLogin";
import { lazyPage } from "@/lib/lazyPage";
import { returning } from "@/lib/returning";

/** Players and visitors each get only their own front page. */
const PlayerHome = lazyPage(() => import("@/components/home/PlayerHome"));

/** Someone was logged in on this device, so their page is most likely the one needed. Fetch it while that's being checked. */
function wasLoggedIn(): boolean {
  try { return Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k)); } catch { return false; }
}
if (window.location.pathname === "/" && wasLoggedIn()) PlayerHome.preload();

export default function Index() {
  const { user, loading } = useAuth();
  if (loading) return <SpiderLogoLoader />;
  return user ? <Suspense fallback={<SpiderLogoLoader />}><PlayerHome userId={user.id} /></Suspense> : <Visitor />;
}

function Visitor() {
  const { signInAsDemo, signInWith } = useAuth();
  const [back] = useState(returning);
  const { toast } = useToast();
  const [mode, setMode] = useState<AuthMode | null>(null);
  const navigate = useNavigate();
  const asked = (useLocation().state as { auth?: AuthMode } | null)?.auth;
  const [busy, setBusy] = useState(false);
  // Coming out of the demo to create an account. Cleared at once, so a refresh doesn't open the form again.
  useEffect(() => {
    if (!asked) return;
    setMode(asked);
    navigate("/", { replace: true, state: null });
  }, [asked, navigate]);
  // Logging in from the front page leads to the front page, whatever they were looking at before.
  const open = (next: AuthMode) => { rememberPlace(null); setMode(next); };
  const startDemo = async () => {
    setBusy(true);
    try {
      const { error } = await signInAsDemo();
      if (error) toast({ title: "The demo didn't start", description: "Check your connection and try again.", variant: "destructive" });
    } finally { setBusy(false); }
  };
  const withGoogle = async () => {
    setBusy(true);
    rememberPlace(null);
    remember(true);
    const { error } = await signInWith("google");
    if (error) { setBusy(false); toast({ title: "Google didn't open", description: "Check your connection and try again.", variant: "destructive" }); }
  };
  return (
    <>
      <PageMeta plainTitle title="Spider League: free app, real spiders, weekly battles" path="/" description="Free, with nothing to download. Photograph a real spider, find out what it is, and enter it in Sunday's Spider Cup. Works on iPhone, Android and computers." />
      <VisitorLanding onCreateAccount={() => open("signup")} onLogIn={() => open("login")} onForgot={() => open("reset")} onGoogle={withGoogle} back={back} loading={busy} onDemo={startDemo} />
      <AuthDialog mode={mode} onModeChange={setMode} />
    </>
  );
}
