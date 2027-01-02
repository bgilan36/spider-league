import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/auth/AuthProvider';
import { DesktopTabLinks } from '@/components/nav/AppTabs';
import { HowItWorksModal } from '@/components/HowItWorksModal';
import NotificationsDropdown from '@/components/NotificationsDropdown';
import { UserProfileMenu } from '@/components/UserProfileMenu';
import LeagueBrand from '@/components/brand/LeagueBrand';
import { LOG_IN_BUTTON } from '@/components/nav/logInButton';
import TipButton from '@/components/nav/TipButton';
import { cn } from '@/lib/utils';

const GlobalHeader: React.FC = () => {
  const location = useLocation();
  const { user, isDemo } = useAuth();

  // The signed-out Home and sign-in pages carry their own logo.
  if (!user && ['/', '/auth'].includes(location.pathname)) return null;
  // On a phone in the demo, the demo bar stays in view instead of this.
  // Signed-in tabs need the room until the screen is wide.
  const wide = user ? 'lg' : 'sm';

  return (
    <header className={cn("sticky top-0 z-40 border-b border-border bg-background", isDemo && "max-md:static")}>
      {/* Four buttons and the wordmark only just fit on a phone, so the spaces between them go first and the buttons stay full size. */}
      <div className="mx-auto flex h-[4.5rem] min-w-0 max-w-6xl items-center gap-3 px-4 max-[389px]:gap-1 max-[389px]:px-3 sm:px-6 lg:h-16">
        <Link to="/" aria-label="Spider League home" className="flex min-h-11 min-w-11 shrink-0 items-center gap-2.5 rounded-lg">
          <LeagueBrand layout="symbol" width={48} decorative className={wide === 'lg' ? 'lg:hidden' : 'sm:hidden'} />
          <LeagueBrand layout="wordmark" width={112} decorative className={cn('h-auto max-[374px]:w-24 max-[359px]:hidden', wide === 'lg' ? 'md:hidden' : 'sm:hidden')} />
          <LeagueBrand width={220} decorative className={cn('hidden', wide === 'lg' ? 'lg:block' : 'sm:block')} />
        </Link>

        {user && <DesktopTabLinks pathname={location.pathname} />}

        <div className="ml-auto flex shrink-0 items-center sm:gap-1">
          {user ? (
            <>
              <Button asChild size="sm" className="mr-1 hidden md:inline-flex">
                <Link to="/upload"><Camera /> Upload a spider</Link>
              </Button>
              <HowItWorksModal />
              {/* Someone trying the demo hasn't played enough to be asked. */}
              {!isDemo && <TipButton />}
              <NotificationsDropdown />
              <UserProfileMenu />
            </>
          ) : (
            <Button asChild variant="outline" className={LOG_IN_BUTTON}><Link to="/auth" state={{ next: location.pathname + location.search }}>Log in</Link></Button>
          )}
        </div>
      </div>
    </header>
  );
};

export default GlobalHeader;
