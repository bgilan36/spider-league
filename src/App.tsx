import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Auth from "./pages/Auth";
import SpiderUpload from "./pages/SpiderUpload";
import SpiderCollection from "./pages/SpiderCollection";
import Leaderboard from "./pages/Leaderboard";
import Roadmap from "./pages/Roadmap";
import AboutUs from "./pages/AboutUs";
import Shop from "./pages/Shop";
import UserCollection from "./pages/UserCollection";
import AdminDashboard from "./pages/AdminDashboard";
import SpiderDex from "./pages/SpiderDex";
import SpeciesGuide from "./pages/SpeciesGuide";
import WeekResults from "./pages/WeekResults";
import PublicCup from "./pages/PublicCup";
import SpiderProfile from "./pages/SpiderProfile";
import EmailStatus from "./pages/EmailStatus";
import UtmCapture from "@/components/week/UtmCapture";
import { AuthProvider } from "@/auth/AuthProvider";
import Layout from "@/components/Layout";
import ReferralCapture from "@/components/ReferralCapture";

import RouteAnnouncer from "@/components/RouteAnnouncer";
import ScrollToTop from "@/components/ScrollToTop";

const queryClient = new QueryClient();

// Set dark theme as default
document.documentElement.classList.add('dark');

const App = () => (
  <QueryClientProvider client={queryClient}>
    <HelmetProvider>
      <AuthProvider>
        <TooltipProvider>
          
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <RouteAnnouncer />
            <ScrollToTop />
            <ReferralCapture />
            <UtmCapture />
            <Layout>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/upload" element={<SpiderUpload />} />
                <Route path="/collection" element={<SpiderCollection />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
                <Route path="/dex" element={<SpiderDex />} />
                <Route path="/species" element={<SpeciesGuide />} />
                <Route path="/battle-history" element={<Navigate to="/" replace />} />
                <Route path="/battle/:battleId" element={<Navigate to="/" replace />} />
                <Route path="/roadmap" element={<Roadmap />} />
                <Route path="/collection/:userId" element={<UserCollection />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/pods" element={<Navigate to="/" replace />} />
                <Route path="/pods/browse" element={<Navigate to="/" replace />} />
                <Route path="/skirmish" element={<Navigate to="/" replace />} />
                <Route path="/leagues" element={<Navigate to="/" replace />} />
                <Route path="/leagues/:leagueId" element={<Navigate to="/" replace />} />
                <Route path="/join/:inviteToken" element={<Navigate to="/" replace />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/week/:weekId" element={<WeekResults />} />
                <Route path="/cup/:weekId" element={<PublicCup />} />
                <Route path="/pods/:podId/week/:weekId" element={<Navigate to="/" replace />} />
                <Route path="/pods/:podId/standings" element={<Navigate to="/" replace />} />
                <Route path="/email" element={<EmailStatus />} />
                <Route path="/spiders/:spiderId" element={<SpiderProfile />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </HelmetProvider>
  </QueryClientProvider>
);

export default App;
