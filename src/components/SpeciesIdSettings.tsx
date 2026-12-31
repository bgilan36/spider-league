import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { catchDate } from "@/lib/dates";

/** Admin: how sure identification must be, how often players keep its answer, and a retry for spiders it missed. */
export default function SpeciesIdSettings() {
  const [minConfidence, setMinConfidence] = useState(70);
  const [kept, setKept] = useState<{ total: number; same: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [missed, setMissed] = useState<{ id: string; nickname: string; image_url: string; created_at: string }[]>([]);
  const [progress, setProgress] = useState<string | null>(null);

  const loadMissed = useCallback(async () => {
    const { data } = await supabase.from("spiders").select("id, nickname, image_url, created_at").ilike("species", "unverified%").order("created_at", { ascending: false }).limit(100);
    setMissed(data ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("species_id_config").select("min_confidence").eq("id", 1).maybeSingle();
      if (data) setMinConfidence(data.min_confidence);
      const { data: fb } = await supabase.from("species_id_feedback").select("is_correct").limit(1000);
      if (fb) setKept({ total: fb.length, same: fb.filter((r) => r.is_correct).length });
    })();
    loadMissed();
  }, [loadMissed]);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("species_id_config").update({ min_confidence: Math.max(0, Math.min(100, Math.round(minConfidence || 0))), updated_at: new Date().toISOString() }).eq("id", 1);
    setSaving(false);
    toast({ title: error ? "That didn't save" : "Saved", description: error?.message });
  };

  const retry = async (list: typeof missed) => {
    let done = 0;
    for (const [i, s] of list.entries()) {
      setProgress(list.length === 1 ? `Looking at ${s.nickname}` : `Looking at ${s.nickname} (${i + 1} of ${list.length})`);
      const { data, error } = await supabase.functions.invoke("spider-identify", { body: { reidentify_spider_id: s.id } });
      if (data?.spider) { done++; continue; }
      const details = await (error as any)?.context?.json?.().catch(() => null);
      // No provider or no credit: every other spider would fail too.
      if (details?.code === "UNAVAILABLE" && done === 0) { toast({ title: "Identification isn't working", description: "Check the AI key in Supabase, then try again.", variant: "destructive" }); break; }
    }
    setProgress(null);
    toast({ title: list.length === 1 ? (done ? "Identified" : "Still not sure what that one is") : `${done} of ${list.length} identified` });
    loadMissed();
  };

  return (
    <Card>
      <CardHeader><CardTitle>Species identification</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="min-confidence">Name the exact species only when at least this sure (%)</Label>
          <div className="flex gap-2">
            <Input id="min-confidence" type="number" min={0} max={100} value={minConfidence} onChange={(e) => setMinConfidence(Number(e.target.value))} className="w-28" />
            <Button variant="outline" onClick={save} disabled={saving}>Save</Button>
          </div>
          <p className="text-sm text-muted-foreground">Below that, players see the genus or family.</p>
        </div>
        {!!kept?.total && <p className="text-sm">Players kept the first answer on {kept.same} of {kept.total} uploads.</p>}
        <div className="border-t border-border pt-5">
          <p className="text-sm">{missed.length === 0 ? "Every spider has been identified." : `${missed.length} spider${missed.length === 1 ? " was" : "s were"} saved without a species.`}</p>
          {missed.length > 0 && (
            <>
              <ul className="mt-3 divide-y divide-border">
                {missed.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-2.5">
                    <img src={s.image_url} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.nickname}</span><span className="block text-sm text-muted-foreground">{catchDate(s.created_at)}</span></span>
                    <Button variant="outline" size="sm" onClick={() => retry([s])} disabled={!!progress}>Identify</Button>
                  </li>
                ))}
              </ul>
              <Button className="mt-3" onClick={() => retry(missed)} disabled={!!progress}>{progress && <Loader2 className="animate-spin" />}{progress ?? "Identify all of them"}</Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
