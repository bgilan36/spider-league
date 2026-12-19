import React from "react";
import { NavLink } from "react-router-dom";
import { Home, Camera, Plus, BookOpen, Trophy, Bug, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match this route AND any deeper routes that conceptually belong to the tab */
  match?: (pathname: string) => boolean;
};

const TABS: Tab[] = [
  { to: "/", label: "This Week", icon: Home, match: (p) => p === "/" || p.startsWith("/week/") },
  {
    to: "/upload",
    label: "Upload spider",
    icon: Camera,
    match: (p) => p.startsWith("/upload"),
  },
  {
    to: "/collection",
    label: "Spiders",
    icon: Bug,
    match: (p) => p.startsWith("/collection") || p.startsWith("/spiders/"),
  },
  {
    to: "/leaderboard",
    label: "Leaderboard",
    icon: Trophy,
    match: (p) => p.startsWith("/leaderboard"),
  },
  {
    to: "/dex",
    label: "Dex",
    icon: BookOpen,
    match: (p) => p.startsWith("/dex") || p.startsWith("/species"),
  },
];

const HIDDEN_ROUTES = ["/auth", "/admin"];

function useShouldHide(pathname: string) {
  return HIDDEN_ROUTES.some((r) => pathname.startsWith(r));
}

export const DesktopTabLinks: React.FC<{ pathname: string }> = ({ pathname }) => {
  if (useShouldHide(pathname)) return null;
  return (
    <nav aria-label="Primary" className="hidden md:block">
      <ul className="flex items-center gap-0.5">
        {TABS.map((tab) => {
          const active = tab.match ? tab.match(pathname) : pathname === tab.to;
          const Icon = tab.icon;
          return (
            <li key={tab.to}>
              <NavLink
                to={tab.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-md px-2.5 text-xs font-medium transition-colors xl:px-3 xl:text-sm",
                  "text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active && "bg-primary/10 text-primary",
                  tab.to === "/upload" && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                )}
              >
                <Icon className="hidden h-4 w-4 xl:block" />
                <span>{tab.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export const MobileTabBar: React.FC<{ pathname: string }> = ({ pathname }) => {
  if (useShouldHide(pathname)) return null;
  return (
    <nav
      aria-label="Primary"
      className={cn(
        "md:hidden fixed bottom-3 left-3 right-3 z-50",
        "pb-[env(safe-area-inset-bottom)]"
      )}
    >
      <div
        className={cn(
          "grid grid-cols-5 items-center gap-0.5 rounded-full border border-border px-1.5 py-2",
          "bg-background/90 supports-[backdrop-filter]:bg-background/75",
          "backdrop-blur-2xl backdrop-saturate-150 shadow-xl"
        )}
      >
        {[TABS[0], TABS[2], TABS[1], TABS[3], TABS[4]].map((tab, i) => {
          const active = tab.match ? tab.match(pathname) : pathname === tab.to;
          const Icon = tab.icon;
          const isHome = i === 0;
          const isCatch = tab.to === "/upload";
          if (isCatch) {
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                aria-label="Upload a spider"
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative -top-2.5 flex min-w-0 flex-col items-center justify-center justify-self-center -my-1 transition-transform",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
                )}
              >
                <span
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform",
                    "group-hover:scale-105 group-active:scale-95",
                    active && "ring-2 ring-ring ring-offset-2 ring-offset-background"
                  )}
                >
                  <Plus className="h-6 w-6" strokeWidth={2.5} />
                </span>
                <span className="mt-0.5 text-[11px] font-semibold leading-none text-foreground">
                  Upload
                </span>
              </NavLink>
            );
          }
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              aria-label={tab.label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 h-12 rounded-full text-[11px] font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isHome && active && "bg-primary text-primary-foreground",
                !isHome && active && "text-primary bg-primary/10",
                !active && "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="w-full truncate text-center">{tab.to === "/leaderboard" ? "Ranks" : tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export const AppTabs: React.FC<{ pathname: string }> = ({ pathname }) => {
  return <MobileTabBar pathname={pathname} />;
};

export default AppTabs;