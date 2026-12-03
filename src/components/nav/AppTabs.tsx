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
    label: "Catch",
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

export const DesktopTabs: React.FC<{ pathname: string }> = ({ pathname }) => {
  if (useShouldHide(pathname)) return null;
  return (
    <nav
      aria-label="Primary"
      className="hidden md:flex sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-lg"
    >
      <div className="container mx-auto px-4">
        <ul className="flex items-center gap-2 h-14">
          {TABS.filter((tab) => pathname !== "/" || tab.to !== "/upload").map((tab) => {
            const active = tab.match ? tab.match(pathname) : pathname === tab.to;
            const Icon = tab.icon;
            return (
              <li key={tab.to}>
                <NavLink
                  to={tab.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center gap-2 rounded-md px-4 h-11 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    "text-muted-foreground hover:text-foreground",
                    active && "text-primary bg-primary/10"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {active && (
                    <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </div>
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
                aria-label="Catch a spider"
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
                  Catch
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
  return (
    <>
      <DesktopTabs pathname={pathname} />
      <MobileTabBar pathname={pathname} />
    </>
  );
};

export default AppTabs;