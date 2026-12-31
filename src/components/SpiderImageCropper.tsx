import { useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Loader2, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";

interface SpiderImageCropperProps {
  file: File | null;
  onCancel: () => void;
  onConfirm: (file: File) => void;
  title?: string;
  description?: string;
  /** Shows a circle, for player pictures. The file is still square. */
  round?: boolean;
  /** Longest side of the finished photo, in pixels. */
  size?: number;
}

export default function SpiderImageCropper({ file, onCancel, onConfirm, title = "Crop your photo", description = "Drag to move the photo. Pinch or use the slider to zoom.", round, size: max = 1600 }: SpiderImageCropperProps) {
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 5;
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [cropPixels, setCropPixels] = useState<Area | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setCrop({ x: 0, y: 0 });
    setZoom(MIN_ZOOM);
    setCropPixels(null);
    setError(null);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const applyCrop = async () => {
    if (!file || !imageUrl || !cropPixels || saving) return;
    setSaving(true);
    setError(null);
    try {
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      const size = Math.max(1, Math.min(max, Math.round(cropPixels.width)));
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser can't crop photos.");
      context.drawImage(image, cropPixels.x, cropPixels.y, cropPixels.width, cropPixels.height, 0, 0, size, size);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error("The cropped photo didn't save. Try again.")), "image/jpeg", 0.92)
      );
      onConfirm(new File([blob], file.name.replace(/\.[^.]+$/, "") + "-cropped.jpg", { type: "image/jpeg" }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This photo couldn't be cropped. Try another one.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(file)} onOpenChange={(open) => { if (!open && !saving) onCancel(); }}>
      <DialogContent className="max-h-[calc(100dvh-1rem)] max-w-xl grid-rows-[auto_minmax(0,1fr)_auto_auto_auto]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div aria-label="Drag to frame your photo" className="relative h-[clamp(160px,40dvh,420px)] min-h-0 w-full touch-none overflow-hidden rounded-xl bg-muted">
          {imageUrl && <Cropper image={imageUrl} crop={crop} zoom={zoom} minZoom={MIN_ZOOM} maxZoom={MAX_ZOOM} aspect={1} cropShape={round ? "round" : "rect"} showGrid={!round} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, pixels) => setCropPixels(pixels)} />}
        </div>
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="icon" className="shrink-0" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 0.25))} disabled={zoom <= MIN_ZOOM}><Minus /></Button>
          <Slider min={MIN_ZOOM} max={MAX_ZOOM} step={0.01} value={[zoom]} onValueChange={([value]) => setZoom(value)} aria-label="Zoom" />
          <Button type="button" variant="outline" size="icon" className="shrink-0" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 0.25))} disabled={zoom >= MAX_ZOOM}><Plus /></Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-2 sm:justify-end">
          <Button type="button" variant="ghost" className="shrink-0" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button type="button" className="min-w-0 flex-1 sm:flex-none" onClick={applyCrop} disabled={!cropPixels || saving}>
            {saving && <Loader2 className="animate-spin" />}Use this photo
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}