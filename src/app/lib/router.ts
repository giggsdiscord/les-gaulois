/** Routeur minimal par ancre (#/agora) : compatible GitHub Pages sans configuration serveur. */
import { useEffect, useState } from 'react';
import { parseRoute, redirectOf, resolveRoute, type Route } from './navigation.ts';

export { parseRoute, type Route };

const hashOf = (r: Route) => `#/${r.name}${r.param ? `/${r.param}` : ''}`;

/** Route courante ; une ancienne adresse (V4.4 → V6.2, liens des notifications) est remplacée par la nouvelle (V6.3). */
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => resolveRoute(parseRoute(window.location.hash)));
  useEffect(() => {
    const onChange = () => {
      const raw = parseRoute(window.location.hash);
      const to = redirectOf(raw);
      if (to && window.location.hash) window.location.replace(hashOf(to));
      setRoute(to ?? raw);
    };
    onChange();
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/**
 * Change d'écran. `replace` remplace l'entrée courante de l'historique (sous-onglets) : le bouton
 * retour du téléphone ramène alors à l'écran précédent, pas au sous-onglet précédent.
 */
export function navigate(name: string, param?: string | null, options: { replace?: boolean } = {}): void {
  const hash = hashOf(resolveRoute({ name, param: param ?? null }));
  if (window.location.hash === hash) return;
  if (options.replace) window.location.replace(hash);
  else window.location.hash = hash;
}
