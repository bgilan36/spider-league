import { useState } from "react";
import { Link } from "react-router-dom";
import TipDialog from "@/components/TipDialog";

const LINK = "py-2 text-left hover:text-foreground focus-visible:outline-none focus-visible:underline";

export default function SiteFooter() {
  const [tip, setTip] = useState(false);
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="max-sm:order-last">© {new Date().getFullYear()} Spider League. Real spiders, never harmed.</p>
        <nav aria-label="More" className="grid grid-cols-2 gap-x-6 gap-y-1 sm:flex">
          <Link to="/demo" className={LINK}>Play the demo</Link>
          <Link to="/identify" className={LINK}>Identify a spider</Link>
          <Link to="/species" className={LINK}>Field guide</Link>
          <Link to="/rules" className={LINK}>Rules</Link>
          <Link to="/privacy" className={LINK}>Privacy</Link>
          <button type="button" className={LINK} onClick={() => setTip(true)}>Tip the team</button>
        </nav>
      </div>
      <TipDialog open={tip} onOpenChange={setTip} />
    </footer>
  );
}
