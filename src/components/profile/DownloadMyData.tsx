import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { myData, saveCopy } from "@/lib/myData";

/** One file with everything the league keeps about this player. */
export default function DownloadMyData({ className }: { className?: string }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const get = async () => {
    setBusy(true);
    try { saveCopy(await myData("copy")); } catch (e) { toast({ title: "Your copy didn't download", description: (e as Error).message, variant: "destructive" }); }
    setBusy(false);
  };
  return <Button type="button" variant="outline" className={className} onClick={get} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Download />}Download my data</Button>;
}
