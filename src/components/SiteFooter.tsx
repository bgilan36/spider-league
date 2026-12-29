import { useState } from "react";
import { Link } from "react-router-dom";
import TipDialog from "@/components/TipDialog";

const LINKS = [["/species", "Field guide"], ["/roadmap", "Roadmap"], ["/shop", "Shop"]] as const;

export default function SiteFooter() {
  const [tip, setTip] = useState(false);
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>© {new Date().getFullYear()} Spider League. Real spiders, never harmed.</p>
        <nav aria-label="More" className="flex flex-wrap gap-x-6 gap-y-1">
          {LINKS.map(([to, label]) => <Link key={to} to={to} className="py-2 hover:text-foreground">{label}</Link>)}
          <button type="button" className="py-2 hover:text-foreground" onClick={() => setTip(true)}>Tip the makers</button>
        </nav>
      </div>
      <TipDialog open={tip} onOpenChange={setTip} />
    </footer>
  );
}
