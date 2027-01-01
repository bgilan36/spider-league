import { Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Index from "./pages/Index";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import KeepCurrent from "@/components/KeepCurrent";
import Layout from "@/components/Layout";
import PageBoundary from "@/components/PageBoundary";
import ReferralCapture from "@/components/ReferralCapture";
import ReturnToPlace from "@/components/ReturnToPlace";
import RouteAnnouncer from "@/components/RouteAnnouncer";
import ScrollToTop from "@/components/ScrollToTop";
import UtmCapture from "@/components/week/UtmCapture";
import { lazyPage } from "@/lib/lazyPage";

const AdminDashboard = lazyPage(() => import("./pages/AdminDashboard"));
const Auth = lazyPage(() => import("./pages/Auth"));
const DeleteAccount = lazyPage(() => import("./pages/DeleteAccount"));
const EmailStatus = lazyPage(() => import("./pages/EmailStatus"));
const Climb = lazyPage(() => import("./pages/Climb"));
const FieldGuide = lazyPage(() => import("./pages/FieldGuide"));
const IdentifySpider = lazyPage(() => import("./pages/IdentifySpider"));
const NotFound = lazyPage(() => import("./pages/NotFound"));
const Privacy = lazyPage(() => import("./pages/Privacy"));
const PublicCup = lazyPage(() => import("./pages/PublicCup"));
const ResetPassword = lazyPage(() => import("./pages/ResetPassword"));
const ShortLink = lazyPage(() => import("./pages/ShortLink"));
const Rules = lazyPage(() => import("./pages/Rules"));
const SpeciesPage = lazyPage(() => import("./pages/SpeciesPage"));
const SpiderCollection = lazyPage(() => import("./pages/SpiderCollection"));
const SpiderProfile = lazyPage(() => import("./pages/SpiderProfile"));
const SpiderUpload = lazyPage(() => import("./pages/SpiderUpload"));
const UserCollection = lazyPage(() => import("./pages/UserCollection"));
const WeekResults = lazyPage(() => import("./pages/WeekResults"));

// Reading a table already retries a dropped connection for seven seconds, so it isn't tried again on top of that. Server functions ask for a second try where they're used.
// With no connection at all, fail and say so instead of waiting without a word, then load by itself once it's back.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, networkMode: "always", refetchOnReconnect: true } } });

// Set dark theme as default
document.documentElement.classList.add('dark');

/** Once the first page is up, quietly fetch the ones people go to next, so opening them doesn't mean waiting. */
function FetchAhead() {
  const { user, loading } = useAuth();
  const signedIn = !!user;
  useEffect(() => {
    if (loading) return;
    const next = signedIn ? [SpiderProfile, SpiderCollection, SpiderUpload, FieldGuide, WeekResults, UserCollection, Climb] : [Climb, Auth, SpiderProfile, WeekResults, FieldGuide];
    const t = window.setTimeout(() => next.forEach((p) => p.preload()), 2500);
    return () => window.clearTimeout(t);
  }, [signedIn, loading]);
  return null;
}

/** The demo used to be at /climb. Keeps `?with=`, so a link to one spider still starts with it. */
const ToDemo = () => <Navigate to={{ pathname: "/demo", search: useLocation().search }} replace />;

function Pages() {
  const { pathname } = useLocation();
  return (
    <PageBoundary at={pathname}>
      <Suspense fallback={<div role="status" aria-label="Loading" className="min-h-[70vh]" />}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/upload" element={<SpiderUpload />} />
          <Route path="/collection" element={<SpiderCollection />} />
          <Route path="/collection/:userId" element={<UserCollection />} />
          <Route path="/spiders/:spiderId" element={<SpiderProfile />} />
          <Route path="/species" element={<FieldGuide />} />
          <Route path="/species/:slug" element={<SpeciesPage />} />
          <Route path="/identify" element={<IdentifySpider />} />
          <Route path="/demo" element={<Climb />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/week/:weekId" element={<WeekResults />} />
          <Route path="/cup/:weekId" element={<PublicCup />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/delete-account" element={<DeleteAccount />} />
          <Route path="/email" element={<EmailStatus />} />
          <Route path="/s/:code" element={<ShortLink fromOwner />} />
          <Route path="/spider/:code" element={<ShortLink />} />
          <Route path="/admin" element={<AdminDashboard />} />
          {/* Pages the league no longer has, for old links and bookmarks. */}
          <Route path="/climb" element={<ToDemo />} />
          <Route path="/dex" element={<Navigate to="/species" replace />} />
          {["/leaderboard", "/battle-history", "/battle/:battleId", "/roadmap", "/shop", "/pods", "/pods/browse", "/pods/:podId/week/:weekId", "/pods/:podId/standings", "/skirmish", "/leagues", "/leagues/:leagueId", "/join/:inviteToken"].map((path) => <Route key={path} path={path} element={<Navigate to="/" replace />} />)}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </PageBoundary>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <HelmetProvider>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <RouteAnnouncer />
            <ScrollToTop />
            <ReferralCapture />
            <UtmCapture />
            <ReturnToPlace />
            <FetchAhead />
            <KeepCurrent />
            <Layout>
              <Pages />
            </Layout>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </HelmetProvider>
  </QueryClientProvider>
);

export default App;
