import { useEffect, useState } from 'react';

export type Route = 'helpdesk' | 'tv' | 'doctor' | 'patient';

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '');
  return name === 'tv' || name === 'doctor' || name === 'patient' ? name : 'helpdesk';
}

/** Hash routing keeps one index.html for every screen, in the app and in a browser. */
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
