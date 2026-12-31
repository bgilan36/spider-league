import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

/** An email to the owner for each new spider, on or off. */
export default function NewSpiderEmails() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.from("site_alerts" as any).select("new_spider_email").eq("id", 1).maybeSingle().then(({ data }) => { if (data) setOn((data as any).new_spider_email); });
  }, []);
  const change = async (next: boolean) => {
    setOn(next);
    const { data, error } = await supabase.from("site_alerts" as any).update({ new_spider_email: next, updated_at: new Date().toISOString() } as any).eq("id", 1).select("id");
    if (error || !data?.length) { setOn(!next); toast({ title: "That didn't save", description: "Try again in a moment.", variant: "destructive" }); }
  };
  if (on === null) return null;
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <Switch checked={on} onCheckedChange={change} aria-label="Email me each new spider" />Email me each new spider
    </label>
  );
}
