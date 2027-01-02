import { useState } from "react";
import Burrito from "@/components/Burrito";
import TipDialog from "@/components/TipDialog";
import { Button } from "@/components/ui/button";

/** The burrito in the header, for anyone who feels like buying one. */
export default function TipButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon" className="[&_svg]:size-5" aria-label="Tip the team" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><Burrito /></Button>
      <TipDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
