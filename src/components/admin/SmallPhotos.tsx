import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { hasSmall, makeSmall, smallName } from "@/lib/smallPhoto";

interface Tally { looked: number; all: number; made: number; failed: number; before: number; after: number }
const MARK = "/object/public/spiders/", AT_ONCE = 4, mb = (n: number) => `${(n / 1_048_576).toFixed(n < 10_485_760 ? 1 : 0)} MB`;

/** Makes the small copy of every photo added before the site made one on upload. Runs in this browser, and is safe to run twice. */
export default function SmallPhotos() {
  const [tally, setTally] = useState<Tally | null>(null);
  const [state, setState] = useState<"idle" | "running" | "done" | "stopped">("idle");

  const run = async () => {
    setState("running");
    const urls: string[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("spiders").select("image_url").order("id").range(from, from + 999);
      if (error) { setState("stopped"); return; }
      urls.push(...data.map((s) => s.image_url).filter(hasSmall));
      if (data.length < 1000) break;
    }
    const queue = [...new Set(urls)], sum: Tally = { looked: 0, all: queue.length, made: 0, failed: 0, before: 0, after: 0 };
    setTally({ ...sum });
    const one = async (url: string) => {
      const there = await fetch(smallName(url), { method: "HEAD", cache: "no-store" });
      if (there.ok) return;
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      const photo = await r.blob(), small = await makeSmall(photo);
      const path = decodeURIComponent(url.slice(url.indexOf(MARK) + MARK.length));
      const { error } = await supabase.storage.from("spiders").upload(smallName(path), small, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw error;
      sum.made++; sum.before += photo.size; sum.after += small.size;
    };
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let url = queue.shift(); url; url = queue.shift()) {
        try { await one(url); } catch (e) { sum.failed++; console.warn("No small copy:", url, e); }
        sum.looked++;
        setTally({ ...sum });
      }
    }));
    setState("done");
  };

  return (
    <Card>
      <CardHeader><CardTitle>Small copies of photos</CardTitle></CardHeader>
      <CardContent>
        <p className="max-w-[65ch] text-sm">Lists and brackets show a small copy of each photo, so pages open quickly on a phone. New photos get one as they're added. This makes one for each older photo and leaves the photo itself alone. Keep this page open until it's finished.</p>
        {tally && <p role="status" className="mt-3 text-sm font-medium">{state === "done" ? "Finished. " : ""}{tally.looked} of {tally.all} photos checked, {tally.made} copies made{tally.made > 0 && `, ${mb(tally.before)} down to ${mb(tally.after)}`}{tally.failed > 0 && `. ${tally.failed} didn't work`}.</p>}
        {state === "stopped" && <p role="alert" className="mt-3 text-sm font-medium">The list of photos didn't load. Try again.</p>}
        <Button className="mt-4" onClick={run} disabled={state === "running"}>{state === "running" && <Loader2 className="animate-spin" />}{state === "running" ? "Making copies" : state === "idle" ? "Make small copies" : "Check again"}</Button>
      </CardContent>
    </Card>
  );
}
