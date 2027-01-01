import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { useAdminRole } from "@/hooks/useAdminRole";
import Emails from "@/components/admin/Emails";
import FeedbackInbox from "@/components/admin/FeedbackInbox";
import Growth from "@/components/admin/Growth";
import NewSpiderEmails from "@/components/admin/NewSpiderEmails";
import WeeklyCupAdmin from "@/components/admin/WeeklyCupAdmin";
import PhotoPrivacy from "@/components/admin/PhotoPrivacy";
import SmallPhotos from "@/components/admin/SmallPhotos";
import PlayerData from "@/components/admin/PlayerData";
import SpeciesIdSettings from "@/components/SpeciesIdSettings";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import { Page, PageTitle } from "@/components/ui/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Admins only. The database checks too, so nobody else could load these numbers by calling it directly. */
export default function AdminDashboard() {
  const { user, loading } = useAuth();
  const { isAdmin, loading: checking } = useAdminRole();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading || checking) return;
    if (!user) navigate("/auth"); else if (!isAdmin) navigate("/");
  }, [user, isAdmin, loading, checking, navigate]);

  if (loading || checking) return <div className="grid min-h-screen place-items-center"><SpiderLogoLoader /></div>;
  if (!isAdmin) return null;
  return (
    <Page>
      <Helmet><title>Admin | Spider League</title><meta name="robots" content="noindex, nofollow" /></Helmet>
      <Link to="/" className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to the site</Link>
      <PageTitle title="Admin" action={<NewSpiderEmails />} />
      <Tabs defaultValue="growth" className="space-y-8">
        <TabsList className="h-auto flex-wrap justify-start bg-secondary">
          <TabsTrigger value="growth" className="min-h-10 px-4">Growth</TabsTrigger>
          <TabsTrigger value="cup" className="min-h-10 px-4">Weekly Cup</TabsTrigger>
          <TabsTrigger value="emails" className="min-h-10 px-4">Emails</TabsTrigger>
          <TabsTrigger value="species" className="min-h-10 px-4">Identification</TabsTrigger>
          <TabsTrigger value="feedback" className="min-h-10 px-4">Feedback</TabsTrigger>
          <TabsTrigger value="data" className="min-h-10 px-4">Player data</TabsTrigger>
        </TabsList>
        <TabsContent value="growth"><Growth /></TabsContent>
        <TabsContent value="cup"><WeeklyCupAdmin /></TabsContent>
        <TabsContent value="emails"><Emails /></TabsContent>
        <TabsContent value="species"><SpeciesIdSettings /></TabsContent>
        <TabsContent value="feedback"><FeedbackInbox /></TabsContent>
        <TabsContent value="data" className="space-y-6"><PlayerData /><SmallPhotos /><PhotoPrivacy /></TabsContent>
      </Tabs>
    </Page>
  );
}
