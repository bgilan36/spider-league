import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import FeedbackForm from "@/components/FeedbackForm";
import GlobalChat from "@/components/GlobalChat";
import OnboardingModal from "@/components/OnboardingModal";
import { PullToRefreshIndicator } from "@/components/PullToRefreshIndicator";
import SiteFooter from "@/components/SiteFooter";
import LeaderboardPreview from "@/components/home/LeaderboardPreview";
import { ClimbCard } from "@/components/climb/ClimbTeaser";
import NewCatches from "@/components/home/NewCatches";
import SightingsMap from "@/components/map/SightingsMap";
import JoinCard from "@/components/share/JoinCard";
import SparPanel from "@/components/spar/SparPanel";
import PastChampions from "@/components/week/PastChampions";
import ThisWeekCard from "@/components/week/ThisWeekCard";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThisWeek } from "@/hooks/useThisWeek";
import { supabase } from "@/integrations/supabase/client";

/** Home for someone who's logged in. */
export default function PlayerHome({ userId }: { userId: string }) {
  const tw = useThisWeek();
  const client = useQueryClient();
  const isMobile = useIsMobile();
  const sparWith = (useLocation().state as { sparWith?: string } | null)?.sparWith;
  const [showOnboarding, setShowOnboarding] = useState(false);

  const refresh = useCallback(() => client.invalidateQueries(), [client]);
  const { pullDistance, isRefreshing, progress, shouldTrigger } = usePullToRefresh({ onRefresh: refresh, disabled: !isMobile });

  useEffect(() => {
    // Only a clear answer opens the welcome. A failed read isn't one.
    supabase.from("profile_settings").select("has_completed_onboarding").eq("id", userId).maybeSingle()
      .then(({ data, error }) => { if (!error && !data?.has_completed_onboarding) setShowOnboarding(true); });
  }, [userId]);

  return (
    <div className="w-full overflow-x-clip">
      <PullToRefreshIndicator pullDistance={pullDistance} isRefreshing={isRefreshing} progress={progress} shouldTrigger={shouldTrigger} />
      <Helmet>
        <title>This week | Spider League</title>
        <meta name="description" content="Your lineup for Sunday's Spider Cup, sparring and past tournaments." />
        <link rel="canonical" href="https://spiderleague.app/" />
      </Helmet>
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-4 sm:space-y-16 sm:px-6 sm:py-8">
        <ThisWeekCard tw={tw} onRetry={refresh} />
        {tw.ready && tw.totalSpiders === 0 ? <ClimbCard starterOnly /> : <><SparPanel onChanged={tw.reload} startWith={sparWith} /><ClimbCard /></>}
        <JoinCard title="Ready to play for real?" />
        <PastChampions hideWinnerOf={tw.failed ? "latest" : tw.unwatched?.id} wait={!tw.ready && !tw.failed} />
        <NewCatches />
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-8">
          <LeaderboardPreview />
          <GlobalChat />
        </div>
        <SightingsMap />
        <FeedbackForm />
      </div>
      <SiteFooter />
      <OnboardingModal open={showOnboarding && (tw.ready || tw.failed)} caught={tw.totalSpiders} onComplete={() => setShowOnboarding(false)} />
    </div>
  );
}
