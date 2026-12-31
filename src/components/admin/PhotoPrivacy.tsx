import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

type Tally = { looked: number; cleaned: number; failed: number };

/** Removes the hidden location from photos added before the site did it on upload. */
export default function PhotoPrivacy() {
  const [tally, setTally] = useState<Tally | null>(null);
  const [state, setState] = useState<"idle" | "running" | "done" | "stopped">("idle");
  const run = async () => {
    setState("running");
    let after = "", sum: Tally = { looked: 0, cleaned: 0, failed: 0 };
    setTally(sum);
    for (;;) {
      const { data, error } = await supabase.functions.invoke("clean-photos", { body: { after } });
      if (error || !data || data.error) { setState("stopped"); return; }
      sum = { looked: sum.looked + data.looked, cleaned: sum.cleaned + data.cleaned, failed: sum.failed + data.failed };
      setTally(sum);
      if (data.done || !data.next) { setState("done"); return; }
      after = data.next;
    }
  };
  return (
    <Card>
      <CardHeader><CardTitle>Hidden locations in photos</CardTitle></CardHeader>
      <CardContent>
        <p className="max-w-[65ch] text-sm">Phones can write the exact spot into a photo's file. New photos are cleaned as they're added. This cleans the older ones. The pictures look the same.</p>
        {tally && <p role="status" className="mt-3 text-sm font-medium">{state === "done" ? "Finished. " : state === "stopped" ? "Stopped early. " : ""}{tally.looked} photos checked, {tally.cleaned} cleaned{tally.failed > 0 && `, ${tally.failed} couldn't be opened`}.</p>}
        <Button className="mt-4" onClick={run} disabled={state === "running"}>{state === "running" && <Loader2 className="animate-spin" />}{state === "running" ? "Checking photos" : state === "idle" ? "Clean older photos" : "Check them again"}</Button>
      </CardContent>
    </Card>
  );
}
