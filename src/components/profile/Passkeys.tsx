import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Fingerprint, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

/** Sign in with a fingerprint, face or screen lock instead of a password. */
export default function Passkeys() {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const { data: keys = [], refetch } = useQuery({ queryKey: ["passkeys"], queryFn: async () => (await supabase.auth.passkey.list()).data ?? [] });
  const add = async () => {
    setBusy(true);
    const { error } = await supabase.auth.registerPasskey();
    setBusy(false);
    if (!error) { void refetch(); toast({ title: "Passkey added", description: "You can use it to log in from now on." }); return; }
    const why = `${(error as { code?: string }).code} ${error.message}`;
    if (/abort|cancel|not ?allowed/i.test(why)) return;
    toast({ title: "The passkey wasn't added", description: /exists|previously/i.test(why) ? "This device already has one for your account." : "Try again, or use another device.", variant: "destructive" });
  };
  const remove = async (id: string) => {
    const { error } = await supabase.auth.passkey.delete({ passkeyId: id });
    if (error) toast({ title: "The passkey wasn't removed", description: "Try again.", variant: "destructive" });
    void refetch();
  };
  return (
    <div className="mt-4 rounded-xl bg-card p-4">
      <p className="text-sm text-muted-foreground">Add a passkey to log in with your fingerprint, face or screen lock.</p>
      {keys.map((k) => (
        <div key={k.id} className="mt-2 flex items-center justify-between gap-3"><span className="min-w-0 truncate text-sm font-medium">{k.friendly_name || "Passkey"}</span><Button variant="ghost" size="icon" aria-label={`Remove ${k.friendly_name || "passkey"}`} onClick={() => remove(k.id)}><Trash2 /></Button></div>
      ))}
      <Button variant="outline" size="sm" className="mt-3" disabled={busy} onClick={add}>{busy ? <Loader2 className="animate-spin" /> : <Fingerprint />}Add a passkey</Button>
    </div>
  );
}
