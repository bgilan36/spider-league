import { useCallback, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

type Design = "spider" | "rival" | "letter";
type Which = "weekly" | Design;
interface Status {
  weekly_email: boolean; relaunch_email: boolean; postal_address: string; relaunch_design: Design; weekly_audience: number; relaunch_audience: number; relaunch_sent: number; relaunch_failed: number;
  starts: string; daily: number; room: number; next_cup: string; last_stop: { created_at: string; detail: { stopped?: string } } | null;
}
const KINDS: { which: Which; label: string }[] = [
  { which: "weekly", label: "Sunday email" }, { which: "spider", label: "Relaunch A: their spider" }, { which: "rival", label: "Relaunch B: the champion" }, { which: "letter", label: "Relaunch C: a note from you" },
];
const LETTER: Record<Design, string> = { spider: "A", rival: "B", letter: "C" };

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("weekly-tournament", { body });
  if (error || !data || data.ok === false || data.error) throw new Error(data?.error ?? "That didn't work. Try again in a moment.");
  return data;
}

/** Both emails to players: what they look like, and whether they're on. Nothing is sent until a switch here is on and there's a mailing address. */
export default function Emails() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);
  const [address, setAddress] = useState("");
  const [shown, setShown] = useState<{ which: Which; first: boolean; subject: string; html: string } | null>(null);
  const [busy, setBusy] = useState("");
  const oops = (e: unknown) => toast({ title: "That didn't work", description: (e as Error).message, variant: "destructive" });

  const load = useCallback(async () => {
    try { const s = await call({ action: "email_status" }) as Status; setStatus(s); setAddress(s.postal_address); setFailed(false); } catch { setFailed(true); }
  }, []);
  const show = useCallback(async (which: Which, first = false) => {
    setBusy(`show-${which}`);
    try { const d = await call({ action: "email_preview", which, first }); setShown({ which, first, subject: d.subject, html: d.html }); } catch (e) { toast({ title: "The preview didn't load", description: (e as Error).message, variant: "destructive" }); }
    setBusy("");
  }, [toast]);
  useEffect(() => { void load(); void show("weekly"); }, [load, show]);

  const save = async (change: Partial<Pick<Status, "weekly_email" | "relaunch_email" | "postal_address" | "relaunch_design">>) => {
    const before = status!;
    setStatus({ ...before, ...change });
    const { data, error } = await supabase.from("site_alerts" as any).update({ ...change, updated_at: new Date().toISOString() } as any).eq("id", 1).select("id");
    if (error || !data?.length) { setStatus(before); oops(new Error("It wasn't saved. Try again.")); return; }
    if (change.postal_address !== undefined) { toast({ title: "Address saved" }); if (shown) void show(shown.which, shown.first); }
  };
  const test = async () => {
    setBusy("test");
    try { const d = await call({ action: "email_test", which: shown!.which, first: shown!.first }); toast({ title: "Test sent", description: `"${d.subject}" is on its way to ${d.to}.` }); } catch (e) { oops(e); }
    setBusy("");
  };

  if (failed) return <p className="py-10 text-muted-foreground">The email settings didn't load. <button type="button" className="font-medium text-primary hover:underline" onClick={() => void load()}>Try again</button></p>;
  if (!status) return <p className="py-10 text-muted-foreground">Loading…</p>;
  const ready = !!status.postal_address, left = Math.max(0, status.relaunch_audience - status.relaunch_sent - status.relaunch_failed);
  const started = new Date(status.starts).getTime() < Date.now();
  const starts = new Date(status.starts).toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>What gets sent</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={(e) => { e.preventDefault(); void save({ postal_address: address.trim() }); }}>
            <Label htmlFor="postal">Mailing address, shown at the bottom of every email</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              <Input id="postal" value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} placeholder="PO Box 000, San Francisco, CA 94117" className="min-w-0 max-w-md flex-1 basis-64" autoComplete="off" />
              <Button type="submit" variant="outline" disabled={address.trim() === status.postal_address}>Save</Button>
            </div>
            {!ready && <p className="mt-2 text-sm text-muted-foreground">US law requires one, so neither email can be switched on without it.</p>}
          </form>
          <div className="mt-6 divide-y divide-border border-t border-border">
            <div className="flex items-start justify-between gap-5 py-5">
              <div>
                <Label htmlFor="weekly-on" className="text-base font-medium">Sunday email</Label>
                <p className="mt-0.5 max-w-[60ch] text-sm text-muted-foreground">Every Sunday, soon after the Cup finishes. Goes to the {status.weekly_audience} players who've been around in the last 90 days.</p>
              </div>
              <Switch id="weekly-on" checked={status.weekly_email} disabled={!ready && !status.weekly_email} onCheckedChange={(on) => void save({ weekly_email: on })} />
            </div>
            <div className="flex items-start justify-between gap-5 py-5">
              <div>
                <Label htmlFor="relaunch-on" className="text-base font-medium">Relaunch email</Label>
                <p className="mt-0.5 max-w-[60ch] text-sm text-muted-foreground">
                  Version {LETTER[status.relaunch_design]}, once, to the {status.relaunch_audience} other players. {started ? "Sent" : `Starts ${starts}, after the Cup, and is sent`} in the evenings, up to {status.daily} emails a day in all, so it takes about four days.
                </p>
                {(status.relaunch_sent > 0 || status.relaunch_failed > 0) && <p className="mt-2 text-sm font-medium">{status.relaunch_sent} sent, {left} to go{status.relaunch_failed > 0 && `, ${status.relaunch_failed} refused`}.</p>}
              </div>
              <Switch id="relaunch-on" checked={status.relaunch_email} disabled={!ready && !status.relaunch_email} onCheckedChange={(on) => void save({ relaunch_email: on })} />
            </div>
          </div>
          {status.last_stop && <p role="status" className="text-sm font-medium">Sending stopped on {new Date(status.last_stop.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} and will try again within the hour. {status.last_stop.detail?.stopped}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Preview</CardTitle></CardHeader>
        <CardContent>
          <div role="group" aria-label="Choose an email" className="flex flex-wrap gap-2">
            {KINDS.map((k) => <Button key={k.which} type="button" size="sm" variant={shown?.which === k.which ? "secondary" : "ghost"} aria-pressed={shown?.which === k.which} disabled={!!busy} onClick={() => void show(k.which)}>{busy === `show-${k.which}` && <Loader2 className="animate-spin" />}{k.label}</Button>)}
          </div>
          {shown && (
            <>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0"><span className="text-muted-foreground">Subject:</span> <b>{shown.subject}</b></p>
                <div className="flex flex-wrap gap-3">
                {shown.which !== "weekly" && (shown.which === status.relaunch_design
                  ? <span className="flex min-h-11 items-center gap-2 text-sm font-medium"><Check className="h-4 w-4 text-primary" />This is the one that goes out</span>
                  : <Button onClick={() => void save({ relaunch_design: shown.which as Design })} disabled={!!busy || status.relaunch_sent > 0}>Use this one</Button>)}
                <Button variant="outline" onClick={() => void test()} disabled={!!busy}>{busy === "test" && <Loader2 className="animate-spin" />}Send me a test</Button>
                </div>
              </div>
              {shown.which !== "weekly" && <label className="mt-3 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm"><Switch checked={shown.first} disabled={!!busy} onCheckedChange={(on) => void show(shown.which, on)} />As someone who never added a spider</label>}
              <iframe title="Email preview" srcDoc={shown.html} sandbox="" className="mt-4 h-[720px] w-full rounded-xl border border-border bg-white" />
              <p className="mt-3 text-sm text-muted-foreground">Drawn as if it were going to you.{shown.which === "weekly" && " The winner is from the last Cup that finished."}</p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
