import React from "react";
import { NavLink } from "react-router-dom";
import { Home, Camera, BookOpen, Trophy, Bug, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match this route AND any deeper routes that conceptually belong to the tab */
  match?: (pathname: string) => boolean;
};

const TABS: Tab[] = [
  { to: "/", label: "This week", icon: Home, match: (p) => p === "/" || p.startsWith("/week/") },
  {
    to: "/upload",
    label: "Upload spider",
    icon: Camera,
    match: (p) => p.startsWith("/upload"),
  },
  {
    to: "/collection",
    label: "My spiders",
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
    <nav aria-label="Primary" className="hidden h-full md:block">
      <ul className="flex h-full items-stretch gap-1 lg:ml-4">
        {TABS.filter((t) => t.to !== "/upload").map((tab) => {
          const active = tab.match ? tab.match(pathname) : pathname === tab.to;
          return (
            <li key={tab.to} className="flex">
              <NavLink
                to={tab.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex items-center whitespace-nowrap px-2 text-sm lg:px-3 font-medium transition-colors",
                  active ? "text-foreground after:absolute after:inset-x-2 lg:after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

/** Phone tab bar: docked to the bottom edge, with uploading in the middle. */
export const MobileTabBar: React.FC<{ pathname: string }> = ({ pathname }) => {
  if (useShouldHide(pathname)) return null;
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="mx-auto grid h-16 max-w-md grid-cols-5">
        {[TABS[0], TABS[2], TABS[1], TABS[3], TABS[4]].map((tab) => {
          const active = tab.match ? tab.match(pathname) : pathname === tab.to;
          const Icon = tab.icon;
          if (tab.to === "/upload") {
            return (
              <NavLink key={tab.to} to={tab.to} aria-label="Upload a spider" aria-current={active ? "page" : undefined} className="grid place-items-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95"><Camera className="h-6 w-6" /></span>
              </NavLink>
            );
          }
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              aria-current={active ? "page" : undefined}
              className={cn("flex min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-medium", active ? "text-primary" : "text-muted-foreground")}
            >
              <Icon className="h-5 w-5" aria-hidden />
              <span className="w-full truncate text-center">{tab.to === "/leaderboard" ? "Ranks" : tab.to === "/collection" ? "Spiders" : tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export const AppTabs: React.FC<{ pathname: string }> = ({ pathname }) => <MobileTabBar pathname={pathname} />;

export default AppTabs;
