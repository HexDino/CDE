import { useCallback, useEffect, useState } from 'react';
import { buildHash, parseHash, type ParsedHash, type RouteId } from './router';

export interface HashRouteState extends ParsedHash {
  navigate: (route: RouteId, params?: Record<string, string | undefined>) => void;
}

export function useHashRoute(): HashRouteState {
  const [state, setState] = useState<ParsedHash>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => setState(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((route: RouteId, params: Record<string, string | undefined> = {}) => {
    const next = buildHash(route, params);
    if (window.location.hash !== next) {
      window.location.hash = next;
    } else {
      setState(parseHash(next));
    }
  }, []);

  return { route: state.route, params: state.params, navigate };
}
