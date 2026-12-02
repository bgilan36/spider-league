import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

type Feedback = { id: string; message: string; created_at: string; sent_at: string | null };

export default function FeedbackInbox() {
  const [rows, setRows] = useState<Feedback[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("feedback_submissions").select("id,message,created_at,sent_at").order("created_at", { ascending: false }).limit(100);
    setError(error ? "Couldn't load feedback." : "");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Player feedback</h2>
        <Button variant="outline" onClick={load} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" /> Refresh</Button>
      </div>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {!loading && !error && !rows.length && <p className="text-muted-foreground">No feedback yet.</p>}
      <div className="divide-y divide-border">
        {rows.map((row) => <article key={row.id} className="py-4">
          <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
            <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString()}</time>
            <span>{row.sent_at ? "Emailed to Brian" : "Saved · email not sent"}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">{row.message}</p>
        </article>)}
      </div>
    </section>
  );
}