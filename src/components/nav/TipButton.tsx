import { useState } from "react";
import TipDialog from "@/components/TipDialog";
import { Button } from "@/components/ui/button";

/** In color, because an outline this small looks like a pill. */
const Burrito = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <g transform="rotate(38 12 12)">
      <path fill="#57C785" d="M5.3 9.5C3.9 7.6 4.5 5.3 6.4 4.7 6.7 2.3 9.1 1.1 11 2.3c1.7-1.5 4.6-.9 5.2 1.3 2.3.2 3.7 3.3 2.4 5.9z" />
      <g fill="#7A4A2B"><circle cx="9.2" cy="5.7" r="1.25" /><circle cx="11.7" cy="7.4" r="1.1" /></g><circle cx="13.6" cy="5.2" r="1.25" fill="#FFF3DC" />
      <path fill="#F0CD93" d="M5.4 8.3c4 1.5 9.2 1.5 13.2 0V15H5.4z" />
      <g fill="#C89A58"><circle cx="8.3" cy="10.9" r=".75" /><circle cx="14.7" cy="11.2" r=".75" /></g>
      <path fill="#DCE8EE" d="M5.1 14.6 18.9 11.8v7.7a3.2 3.2 0 0 1-3.2 3.2H8.3a3.2 3.2 0 0 1-3.2-3.2z" />
      <path fill="#A9BFCA" d="M5.1 18.3 18.9 14v2.2L5.1 20.4z" />
    </g>
  </svg>
);

/** The burrito in the header, for anyone who feels like buying one. */
export default function TipButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon" className="[&_svg]:size-[1.375rem]" aria-label="Tip the team" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><Burrito /></Button>
      <TipDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
