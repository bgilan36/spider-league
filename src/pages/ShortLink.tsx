import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import { rememberInviter } from "@/components/ReferralCapture";
import { supabase } from "@/integrations/supabase/client";

/** /s/abcdef12: the start of a spider's ID, short enough to read in a text message. */
export default function ShortLink() {
  const { code = "" } = useParams();
  const { user, loading } = useAuth();
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => {
    if (loading) return;
    const id = code.toLowerCase();
    if (!/^[0-9a-f]{8}$/.test(id)) { setTo("/"); return; }
    void supabase.from("spiders").select("id, owner_id").gte("id", `${id}-0000-0000-0000-000000000000`).lte("id", `${id}-ffff-ffff-ffff-ffffffffffff`).order("created_at").limit(1).maybeSingle().then(({ data }) => {
      // Players only make these links for their own spiders, so a new player who joins from one came from its owner.
      if (data && !user) rememberInviter(data.owner_id);
      setTo(data ? `/spiders/${data.id}` : "/");
    });
  }, [code, loading, user]);
  return to ? <Navigate to={to} replace /> : <div className="grid min-h-[60vh] place-items-center"><SpiderLogoLoader /></div>;
}
