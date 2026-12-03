import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Heart, Home, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAuth } from '@/auth/AuthProvider';
import { DesktopTabLinks } from '@/components/nav/AppTabs';
import { HowItWorksModal } from '@/components/HowItWorksModal';
import NotificationsDropdown from '@/components/NotificationsDropdown';
import { UserProfileMenu } from '@/components/UserProfileMenu';

const GlobalHeader: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();
  const [tipModalOpen, setTipModalOpen] = useState(false);
  const [selectedAmount, setSelectedAmount] = useState<string>('5');
  const isHomeRoute = location.pathname === '/';

  const normalizedAmount = useMemo(() => {
    const parsed = Number.parseFloat(selectedAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed.toFixed(2);
  }, [selectedAmount]);

  const venmoWebUrl = useMemo(() => {
    if (!normalizedAmount) return 'https://venmo.com/u/Brian-Gilan';
    const params = new URLSearchParams({
      txn: 'pay',
      amount: normalizedAmount,
      note: 'Spider League tip',
    });
    return `https://venmo.com/u/Brian-Gilan?${params.toString()}`;
  }, [normalizedAmount]);

  const venmoAppUrl = useMemo(() => {
    if (!normalizedAmount) return 'venmo://users/Brian-Gilan';
    const params = new URLSearchParams({
      txn: 'pay',
      recipients: 'Brian-Gilan',
      amount: normalizedAmount,
      note: 'Spider League tip',
    });
    return `venmo://paycharge?${params.toString()}`;
  }, [normalizedAmount]);

  // The signed-out Home page already has its own centered brand introduction.
  if (isHomeRoute && !user) return null;

  const getPageTitle = () => {
    const routes: Record<string, string> = {
      '/': 'This Week',
      '/auth': 'Sign In',
      '/upload': 'Catch a Spider',
      '/collection': 'My Spiders',
      '/leaderboard': 'Leaderboard',
      '/dex': 'SpiderDex',
      '/battle-history': 'Battles',
      '/roadmap': 'Roadmap',
      '/shop': 'Shop',
      '/leagues': 'Friend Pods',
      '/pods': 'Friend Pods',
      '/species': 'Field Guide',
      '/admin': 'Admin Dashboard',
    };

    if (location.pathname.startsWith('/pods/')) return location.pathname.endsWith('/standings') ? 'Pod Standings' : 'Pod Tournament';
    if (location.pathname.startsWith('/week/') || location.pathname.startsWith('/cup/')) return 'Spider Cup';
    if (location.pathname.startsWith('/spiders/')) return 'Spider Profile';
    if (location.pathname.startsWith('/battle/')) return 'Battle Arena';
    if (location.pathname.startsWith('/collection/')) return 'Player Collection';
    if (location.pathname.startsWith('/leagues/')) return 'Friend Pod';
    if (location.pathname.startsWith('/join/')) return 'Join Pod';

    return routes[location.pathname] || 'Spider League';
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
      <div className="container mx-auto flex h-16 min-w-0 items-center gap-2 px-3 sm:px-4">
        <Link
          to="/"
          aria-label="Spider League home"
          className="flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-md transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img
            src="/lovable-uploads/12c04e49-1f4c-4ed1-b840-514c07b83c24.png"
            alt=""
            className="h-8 w-auto sm:h-9"
          />
          <span className="hidden text-sm font-semibold text-foreground xl:inline">Spider League</span>
        </Link>

        {user && <DesktopTabLinks pathname={location.pathname} />}

        <span className="min-w-0 flex-1 truncate text-center text-sm font-semibold md:hidden">
          {getPageTitle()}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-0 sm:gap-1">
          {user ? (
            <>
              <NotificationsDropdown />
              <HowItWorksModal />
            </>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  asChild
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-foreground"
                  aria-label="Open SpiderDex"
                >
                  <Link to="/dex"><BookOpen className="h-4 w-4" /></Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent>SpiderDex collection</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={() => setTipModalOpen(true)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Buy the devs a coffee"
              >
                <Heart className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Buy the devs a coffee</TooltipContent>
          </Tooltip>

          {user ? (
            <UserProfileMenu />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              asChild
              className="text-muted-foreground hover:text-foreground"
              aria-label="Home"
            >
              <Link to="/"><Home className="h-4 w-4" /></Link>
            </Button>
          )}
        </div>
      </div>

      <Dialog open={tipModalOpen} onOpenChange={setTipModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Support Spider League</DialogTitle>
            <DialogDescription>Tip the devs on Venmo. Quick tip is $5, or enter your own amount.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {['5', '10', '20'].map((amount) => (
                <Button key={amount} type="button" variant={selectedAmount === amount ? 'default' : 'outline'} onClick={() => setSelectedAmount(amount)}>
                  ${amount}
                </Button>
              ))}
            </div>

            <div className="space-y-2">
              <label htmlFor="custom-tip-amount" className="text-sm font-medium">Custom amount (USD)</label>
              <Input
                id="custom-tip-amount"
                inputMode="decimal"
                placeholder="5.00"
                value={selectedAmount}
                onChange={(e) => setSelectedAmount(e.target.value)}
              />
            </div>

            <div className="text-sm text-muted-foreground">
              Venmo username: <span className="font-medium text-foreground">@Brian-Gilan</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button asChild disabled={!normalizedAmount}><a href={venmoAppUrl}>Open Venmo App</a></Button>
              <Button asChild variant="outline" disabled={!normalizedAmount}>
                <a href={venmoWebUrl} target="_blank" rel="noopener noreferrer">Pay on Venmo Web</a>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
};

export default GlobalHeader;
