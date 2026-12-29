import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";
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
import SiteFooter from "@/components/SiteFooter";
import ThisWeekCard from "@/components/week/ThisWeekCard";
import PastChampions from "@/components/week/PastChampions";
import SparPanel from "@/components/spar/SparPanel";
import OnboardingModal from "@/components/OnboardingModal";
import PublishErrorPanel from "@/components/PublishErrorPanel";
import GlobalChat from "@/components/GlobalChat";
import SpiderUploadHeatmap from "@/components/SpiderUploadHeatmap";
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
  const [busy, setBusy] = useState(false);
  const startDemo = async () => {
    setBusy(true);
    try {
      const { error } = await signInAsDemo();
      if (error) toast({ title: "The demo didn't start", description: error.message, variant: "destructive" });
    } finally { setBusy(false); }
  };
  return (
    <>
      <Helmet>
            <title>Spider League — Weekly Spider Cup</title>
            <meta name="description" content="Photograph real spiders and compete in the weekly Spider Cup, revealed every Sunday." />
            <link rel="canonical" href="https://www.spiderleague.app/" />
            <meta property="og:title" content="Spider League — Weekly Spider Cup" />
            <meta property="og:description" content="Photograph real spiders and compete in the weekly Spider Cup, revealed every Sunday." />
            <meta property="og:url" content="https://www.spiderleague.app/" />
            <script type="application/ld+json">{JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "Spider League",
              url: "https://www.spiderleague.app/",
              potentialAction: {
                "@type": "SearchAction",
                target: "https://www.spiderleague.app/leaderboard"
              }
            })}</script>
      </Helmet>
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
        <link rel="canonical" href="https://www.spiderleague.app/" />
      </Helmet>
      <PublishErrorPanel />
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-4 sm:space-y-16 sm:px-6 sm:py-8">
        <ThisWeekCard tw={tw} />
        <SparPanel onChanged={tw.reload} startWith={sparWith} />
        <PastChampions hideWinnerOf={tw.unwatched?.id} />
        <NewCatches />
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-8">
          <LeaderboardPreview />
          <GlobalChat />
        </div>
        <SpiderUploadHeatmap />
        <FeedbackForm />
      </div>
      <SiteFooter />
      <OnboardingModal open={showOnboarding} onComplete={() => setShowOnboarding(false)} />
    </div>
  );
}

export default Index;
