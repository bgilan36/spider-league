import React from 'react';
import GlobalHeader from '@/components/GlobalHeader';
import AppTabs from '@/components/nav/AppTabs';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import DemoBar from '@/components/demo/DemoBar';
import { cn } from '@/lib/utils';

interface LayoutProps {
  children: React.ReactNode;
}

const HIDDEN_ROUTES = ['/auth', '/admin'];

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { pathname } = useLocation();
  const { user, isDemo } = useAuth();
  const hideNav = HIDDEN_ROUTES.some((r) => pathname.startsWith(r)) || !user;
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <GlobalHeader />
      <DemoBar />
      {!hideNav && <AppTabs pathname={pathname} />}
      {/* The demo bar stays in view, so anything that sticks or scrolls to the top needs more room. */}
      <main id="main-content" className={cn(!hideNav && 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0', isDemo && '[--page-top:9rem]')}>{children}</main>
    </>
  );
};

export default Layout;
