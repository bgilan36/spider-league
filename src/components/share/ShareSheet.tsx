import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, Link2, Share2 } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import Segmented from "@/components/ui/segmented";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { drawCard, SIZE, type Shape } from "@/lib/share/canvas";
import { cardFor, wordsFor, type ShareMoment } from "@/lib/share/moments";
import { storePreview } from "@/lib/share/store";
import { logEvent } from "@/lib/tournament";
import { cn } from "@/lib/utils";

const TITLE: Record<ShareMoment["kind"], string> = {
  catch: "Share your catch", spider: "Share this spider", spar: "Share the win", lineup: "Share your lineup", match: "Share this match",
  champion: "Share the champion", dex: "Share your finds", rank: "Share your rank", invite: "Invite a friend",
};

/** One place to share from: the picture, a message you can edit, and the ways to send it. */
export default function ShareSheet({ moment, onClose }: { moment: ShareMoment; onClose: () => void }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [shape, setShape] = useState<Shape>("tall");
  const [made, setMade] = useState<Partial<Record<Shape, { url: string; file: File } | "failed">>>({});
  const [copied, setCopied] = useState(false);
  const words = useMemo(() => wordsFor(moment, user?.id), [moment, user?.id]);
  const [text, setText] = useState(words.text);
  const urls = useRef<string[]>([]);
  const started = useRef(new Set<Shape>());
  const now = made[shape], picture = now && now !== "failed" ? now : null;

  // The picture is ready before anyone taps Share. Phones only open the share menu straight from a tap.
  useEffect(() => {
    if (started.current.has(shape)) return;
    started.current.add(shape);
    void drawCard(cardFor(moment), shape).catch(() => null).then((blob) => {
      if (!blob) { setMade((m) => ({ ...m, [shape]: "failed" })); return; }
      const url = URL.createObjectURL(blob);
      urls.current.push(url);
      setMade((m) => ({ ...m, [shape]: { url, file: new File([blob], `${words.file}.jpg`, { type: "image/jpeg" }) } }));
    });
  }, [moment, shape, words.file]);
  useEffect(() => { void storePreview(moment, user?.id); }, [moment, user?.id]);
  useEffect(() => { const list = urls.current; return () => list.forEach((u) => URL.revokeObjectURL(u)); }, []);

  const log = (via: string) => void logEvent("share_clicked", { surface: moment.kind, via, shape }, "cupId" in moment ? moment.cupId : null);
  const message = `${text.trim()}${text.trim() ? "\n" : ""}${words.url}`;
  const withPicture = !!picture && !!navigator.canShare?.({ files: [picture.file] });
  const canShare = typeof navigator.share === "function";

  const copy = async (what: string, value: string, via: string) => {
    log(via);
    try { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 2000); toast({ title: `${what} copied` }); }
    catch { toast({ title: "Copying didn't work", description: value }); }
  };
  const share = async () => {
    log("menu");
    try {
      // The link goes inside the message: with a picture attached, some apps drop a separate one.
      await navigator.share(withPicture ? { files: [picture!.file], text: message } : { title: words.title, text: text.trim(), url: words.url });
      onClose();
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copy("Message", message, "menu-failed");
    }
  };
  const save = () => {
    if (!picture) return;
    log("save");
    const a = document.createElement("a");
    a.href = picture.url; a.download = picture.file.name; a.click();
  };

  const [w, h] = SIZE[shape];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[98dvh] max-w-md gap-4 overflow-y-auto sm:max-w-3xl">
        <DialogTitle className="font-display pr-10 text-xl font-bold">{TITLE[moment.kind]}</DialogTitle>
        <DialogDescription className="sr-only">A picture and a message, ready to send.</DialogDescription>
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-7">
          <div className="grid place-items-center">
            <div className={cn("w-full overflow-hidden rounded-xl bg-secondary ring-1 ring-border", shape === "tall" && "max-w-[min(100%,34dvh)] sm:max-w-full")} style={{ aspectRatio: `${w} / ${h}` }}>
              {picture ? <img src={picture.url} alt={`Picture to share: ${words.title}`} className="h-full w-full" /> : now === "failed" ? <p className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">The picture didn't load. You can still send the message and link.</p> : <span className="block h-full w-full animate-pulse bg-card" role="status" aria-label="Making your picture" />}
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Segmented label="Picture shape" value={shape} onChange={setShape} options={[{ value: "tall", label: "For messages" }, { value: "wide", label: "For posts" }]} />
            <div className="space-y-2">
              <Label htmlFor="share-text">Message</Label>
              <Textarea id="share-text" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={400} className="resize-none text-base" />
              <p className="break-all text-sm text-muted-foreground">{words.url.replace("https://", "").replace(/\?ref=.*/, "")}</p>
            </div>
            <div className="mt-auto grid grid-cols-2 gap-3">
              {canShare ? <Button size="lg" className="col-span-2" disabled={!now} onClick={share}><Share2 />Share</Button>
                : <Button size="lg" className="col-span-2" onClick={() => copy("Message and link", message, "copy-message")}>{copied ? <Check /> : <Share2 />}Copy message and link</Button>}
              <Button variant="outline" onClick={() => copy("Link", words.url, "copy-link")}>{copied && canShare ? <Check /> : <Link2 />}Copy link</Button>
              <Button variant="outline" disabled={!picture} onClick={save}><Download />Save picture</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
