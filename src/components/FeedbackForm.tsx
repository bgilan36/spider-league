import { useRef, useState, type FormEvent } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export default function FeedbackForm() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const submission = useRef<{ id: string; message: string } | null>(null);
  const inFlight = useRef(false);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const text = message.trim();
    if (!text || inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setStatus("");
    setError("");
    if (submission.current?.message !== text) submission.current = { id: crypto.randomUUID(), message: text };
    try {
      const { data, error: sendError } = await supabase.functions.invoke("submit-feedback", { body: submission.current });
      if (sendError) {
        let description = "Couldn't send feedback. Please retry.";
        if (sendError instanceof FunctionsHttpError) {
          const details = await sendError.context.json().catch(() => null);
          description = details?.error ?? description;
        }
        throw new Error(description);
      }
      if (!data?.ok) throw new Error(data?.error ?? "Couldn't send feedback. Please retry.");
      setMessage("");
      submission.current = null;
      setStatus("Sent to Brian. Thank you.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't send feedback. Please retry.");
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  if (!open && !status) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-8">
        <p className="text-muted-foreground">Something missing or not working? It goes straight to Brian, who makes the league.</p>
        <Button variant="outline" onClick={() => setOpen(true)}>Send feedback</Button>
      </section>
    );
  }
  return (
    <section className="border-t border-border pt-8">
      <form onSubmit={send} className="max-w-2xl space-y-3">
        <Label htmlFor="player-feedback" className="text-base font-semibold">Your feedback</Label>
        <Textarea id="player-feedback" autoFocus={open} value={message} maxLength={5000} disabled={sending} onChange={(event) => { setMessage(event.target.value); setStatus(""); setError(""); }} className="min-h-28 text-base" />
        <Button type="submit" disabled={sending || !message.trim()} className="w-full sm:w-auto">{sending && <Loader2 className="animate-spin" />}{sending ? "Sending…" : "Send feedback"}</Button>
        {status && <p role="status" className="text-sm text-success">{status}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
    </section>
  );
}
