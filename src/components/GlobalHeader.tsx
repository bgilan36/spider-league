import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/auth/AuthProvider';
import { DesktopTabLinks } from '@/components/nav/AppTabs';
import { HowItWorksModal } from '@/components/HowItWorksModal';
import NotificationsDropdown from '@/components/NotificationsDropdown';
import { UserProfileMenu } from '@/components/UserProfileMenu';

const LOGO = '/lovable-uploads/12c04e49-1f4c-4ed1-b840-514c07b83c24.png';

const GlobalHeader: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();

  // The signed-out Home page has its own header.
  if (location.pathname === '/' && !user) return null;

  const getPageTitle = () => {
    const routes: Record<string, string> = {
      '/': 'This week',
      '/auth': 'Sign In',
      '/upload': 'Upload a spider',
      '/collection': 'My spiders',
      '/leaderboard': 'Leaderboard',
      '/dex': 'Spider dex',
      '/battle-history': 'Battles',
      '/roadmap': 'Roadmap',
      '/shop': 'Shop',
      '/leagues': 'Friend Pods',
      '/pods': 'Friend Pods',
      '/species': 'Field guide',
      '/admin': 'Admin',
    };

    if (location.pathname.startsWith('/pods/')) return location.pathname.endsWith('/standings') ? 'Pod Standings' : 'Pod Tournament';
    if (location.pathname.startsWith('/week/') || location.pathname.startsWith('/cup/')) return 'Spider Cup';
    if (location.pathname.startsWith('/spiders/')) return 'Spider';
    if (location.pathname.startsWith('/battle/')) return 'Battle Arena';
    if (location.pathname.startsWith('/collection/')) return 'Player';
    if (location.pathname.startsWith('/leagues/')) return 'Friend Pod';
    if (location.pathname.startsWith('/join/')) return 'Join Pod';

    return routes[location.pathname] || 'Spider League';
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 min-w-0 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link to="/" aria-label="Spider League home" className="flex min-h-11 min-w-11 shrink-0 items-center gap-2.5 rounded-lg">
          <img src={LOGO} alt="" className="h-8 w-8 object-contain" />
          <span className="font-display hidden text-base font-bold lg:inline">Spider League</span>
        </Link>

        {user && <DesktopTabLinks pathname={location.pathname} />}

        <span className="min-w-0 flex-1 truncate text-base font-semibold md:hidden">{getPageTitle()}</span>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {user ? (
            <>
              <Button asChild size="sm" className="mr-1 hidden md:inline-flex">
                <Link to="/upload"><Camera /> Upload a spider</Link>
              </Button>
              <HowItWorksModal />
              <NotificationsDropdown />
              <UserProfileMenu />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm"><Link to="/species">Field guide</Link></Button>
              <Button asChild size="sm"><Link to="/">Join the league</Link></Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default GlobalHeader;
