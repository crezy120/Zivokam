import React, { useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { CustomerApp } from './components/CustomerApp';
import { PartnerDashboard } from './components/PartnerDashboard';
import { ToastShelf } from './components/ToastShelf';
import { ZhingatProvider } from './lib/store';

type AppRoute = '/' | '/partner' | '/admin';

function resolveRoute(): AppRoute {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path.startsWith('/admin') || hash === '#/admin') return '/admin';
  if (path.startsWith('/partner') || hash === '#/partner') return '/partner';
  return '/';
}

function ZhingatRouter() {
  const [route, setRoute] = useState<AppRoute>(() => resolveRoute());

  const navigate = (next: AppRoute) => {
    setRoute(next);
    window.history.pushState({}, '', next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    const onPop = () => setRoute(resolveRoute());
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setRoute('/admin');
        window.history.pushState({}, '', '/admin');
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (route === '/admin') {
    return <AdminPanel onBackToStorefront={() => navigate('/')} />;
  }

  if (route === '/partner') {
    return <PartnerDashboard onBackToStorefront={() => navigate('/')} />;
  }

  return (
    <CustomerApp
      onNavigatePartner={() => navigate('/partner')}
      onOpenSecretAdmin={() => navigate('/admin')}
    />
  );
}

export default function App() {
  return (
    <ZhingatProvider>
      <ZhingatRouter />
      <ToastShelf />
    </ZhingatProvider>
  );
}
