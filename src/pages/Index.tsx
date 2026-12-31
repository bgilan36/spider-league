import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { useToast } from "@/components/ui/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { PullToRefreshIndicator } from "@/components/PullToRefreshIndicator";
import { useIsMobile } from "@/hooks/use-mobile";
import { useThisWeek } from "@/hooks/useThisWeek";
import AuthDialog, { type AuthMode } from "@/components/home/AuthDialog";
import VisitorLanding from "@/components/home/VisitorLanding";
import LeaderboardPreview from "@/components/home/LeaderboardPreview";
import NewCatches from "@/components/home/NewCatches";
import PageMeta from "@/components/PageMeta";
import SiteFooter from "@/components/SiteFooter";
import ThisWeekCard from "@/components/week/ThisWeekCard";
import PastChampions from "@/components/week/PastChampions";
import SparPanel from "@/components/spar/SparPanel";
import JoinCard from "@/components/share/JoinCard";
import OnboardingModal from "@/components/OnboardingModal";
import PublishErrorPanel from "@/components/PublishErrorPanel";
import GlobalChat from "@/components/GlobalChat";
import SightingsMap from "@/components/map/SightingsMap";
import FeedbackForm from "@/components/FeedbackForm";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";

const Index = () => {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center"><SpiderLogoLoader /></div>;
  return user ? <PlayerHome userId={user.id} /> : <Visitor />;
};

function Visitor() {
  const { signInAsDemo } = useAuth();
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
  const startDemo = async () => {
    setBusy(true);
    try {
      const { error } = await signInAsDemo();
      if (error) toast({ title: "The demo didn't start", description: error.message, variant: "destructive" });
    } finally { setBusy(false); }
  };
  return (
    <>
      <PageMeta plainTitle title="Spider League: photograph real spiders and enter the weekly Spider Cup" path="/" description="A free game about real spiders. Photograph one, find out what species it is, and enter it in the Spider Cup, a tournament every Sunday." />
      <VisitorLanding onCreateAccount={() => setMode("signup")} onLogIn={() => setMode("login")} loading={busy} onDemo={startDemo} />
      <AuthDialog mode={mode} onModeChange={setMode} />
    </>
  );
}

function PlayerHome({ userId }: { userId: string }) {
  const tw = useThisWeek();
  const client = useQueryClient();
  const isMobile = useIsMobile();
  const sparWith = (useLocation().state as { sparWith?: string } | null)?.sparWith;
  const [showOnboarding, setShowOnboarding] = useState(false);

  const refresh = useCallback(async () => { await Promise.all([tw.reload(), client.invalidateQueries()]); }, [tw.reload, client]);
  const { pullDistance, isRefreshing, progress, shouldTrigger } = usePullToRefresh({ onRefresh: refresh, disabled: !isMobile });

  useEffect(() => {
    supabase.from("profile_settings").select("has_completed_onboarding").eq("id", userId).maybeSingle()
      .then(({ data }) => { if (!data || data.has_completed_onboarding === false) setShowOnboarding(true); });
  }, [userId]);

  return (
    <div className="w-full overflow-x-clip">
      <PullToRefreshIndicator pullDistance={pullDistance} isRefreshing={isRefreshing} progress={progress} shouldTrigger={shouldTrigger} />
      <Helmet>
        <title>This week | Spider League</title>
        <meta name="description" content="Your lineup for Sunday's Spider Cup, sparring and past tournaments." />
        <link rel="canonical" href="https://spiderleague.app/" />
      </Helmet>
      <PublishErrorPanel />
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-4 sm:space-y-16 sm:px-6 sm:py-8">
        <ThisWeekCard tw={tw} />
        <SparPanel onChanged={tw.reload} startWith={sparWith} />
        <JoinCard title="Ready to play for real?" />
        <PastChampions hideWinnerOf={tw.unwatched?.id} />
        <NewCatches />
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-8">
          <LeaderboardPreview />
          <GlobalChat />
        </div>
        <SightingsMap />
        <FeedbackForm />
      </div>
      <SiteFooter />
      <OnboardingModal open={showOnboarding} onComplete={() => setShowOnboarding(false)} />
    </div>
  );
}

export default Index;
