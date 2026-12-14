import { useEffect, useState } from 'react';
import { InvitationPage } from './pages/InvitationPage';
import { AdminPage } from './pages/AdminPage';

interface RouteState {
  pathname: string;
  search: string;
}

function parseRoute(route: RouteState) {
  const path = route.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(route.search);
  const autostart = params.get('autostart') === '1';

  if (path === '/admin') {
    return { view: 'admin' as const, slug: null, autostart };
  }

  const inviteMatch = path.match(/^\/invite\/([^/]+)$/);
  if (inviteMatch) {
    return {
      view: 'invite' as const,
      slug: decodeURIComponent(inviteMatch[1]),
      autostart,
    };
  }

  const queryGuest = params.get('guest');
  return {
    view: 'invite' as const,
    slug: queryGuest ? queryGuest.trim() : null,
    autostart,
  };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));

  useEffect(() => {
    const onPopState = () => {
      setRoute({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToSlug = (slug: string) => {
    const nextPath = `/invite/${encodeURIComponent(slug)}`;
    window.history.pushState({}, '', nextPath);
    setRoute({ pathname: nextPath, search: '' });
  };

  const parsed = parseRoute(route);

  if (parsed.view === 'admin') {
    return <AdminPage />;
  }

  return (
    <InvitationPage
      slug={parsed.slug}
      autostart={parsed.autostart}
      onNavigateToSlug={navigateToSlug}
    />
  );
}
