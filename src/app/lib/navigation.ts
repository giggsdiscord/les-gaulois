/**
 * Organisation des écrans (V6.3) : 6 onglets selon ce que le joueur veut faire, anciennes routes
 * redirigées (liens des notifications, signets), sous-onglets de l'Agora débloqués par Acte.
 * Pur (aucun DOM) : testé dans tests/app/navigation.test.ts.
 */
/** Écran et paramètre lus dans l'ancre (#/agora/duels). */
export type Route = { name: string; param: string | null };

export type TabId = 'aujourdhui' | 'hameau' | 'economie' | 'villageois' | 'agora' | 'taverne';

export interface TabDef {
  id: TabId;
  label: string;
  emoji: string;
  /** Ce qu'on y fait, en une phrase (visite guidée). */
  summary: string;
}

export const TABS: readonly TabDef[] = [
  { id: 'aujourdhui', label: "Aujourd'hui", emoji: '🏠', summary: 'Votre énergie, les 4 réserves du hameau, les 3 à 5 choses à faire maintenant (bouton « Faire ») et vos quêtes du jour, de la semaine et de l’Acte.' },
  { id: 'hameau', label: 'Hameau', emoji: '🗺️', summary: 'La carte : touchez un bâtiment pour voir sa prochaine étape et agir dessus. Dessous : les événements (visiteurs, voisins) et la gestion automatique (résidents, chauffage, entretien).' },
  { id: 'economie', label: 'Économie', emoji: '💰', summary: 'Tout ce qui rapporte : caisse, marché, installations automatiques, commandes, résidents au travail et fonds souverain.' },
  { id: 'villageois', label: 'Villageois', emoji: '👥', summary: 'Vos résidents : poste de travail, humeur, caractère, et les ordres gratuits (prime, grâce, pilori, bannissement, exécution).' },
  { id: 'agora', label: 'Agora', emoji: '🏛️', summary: 'La politique : scrutins, élections, immigration, tribunal, Constitution et duels.' },
  { id: 'taverne', label: 'Taverne', emoji: '🍻', summary: 'Le chat du hameau, la salle de l’Agora et les chuchotements, avec la Gazette du jour et le bilan de la semaine épinglés.' },
];

export const DEFAULT_ROUTE: Route = { name: 'aujourdhui', param: null };

export function parseRoute(hash: string): Route {
  const [name = '', param = null] = hash.replace(/^#\/?/, '').split('/');
  return { name: name || DEFAULT_ROUTE.name, param: param || null };
}

/** Routes connues (onglets + écrans ouverts au besoin). */
const KNOWN = new Set<string>(['aujourdhui', 'hameau', 'agir', 'economie', 'villageois', 'agora', 'duel', 'taverne', 'gazette', 'compte', 'admin']);

/** Sous-pages du menu du compte (avatar). */
export const ACCOUNT_PAGES = ['fiche', 'journal', 'fournisseurs', 'registre'] as const;
export type AccountPage = (typeof ACCOUNT_PAGES)[number];

/** Canaux de la Taverne dans l'adresse (#/taverne/agora). */
export const TAVERN_PARAMS = ['place', 'agora', 'chuchotements'] as const;

const same = (a: Route, b: Route) => a.name === b.name && (a.param ?? null) === (b.param ?? null);

/**
 * Route à afficher pour une adresse : les anciennes (V4.4 → V6.2) sont redirigées vers la nouvelle
 * organisation. Renvoie `null` si l'adresse est déjà bonne.
 */
export function redirectOf(route: Route): Route | null {
  const p = route.param;
  let to: Route;
  switch (route.name) {
    case 'carte':
      to = DEFAULT_ROUTE;
      break;
    case 'metier':
      // Fiche et journal vont au menu du compte ; une catégorie d'actions reste une catégorie
      to = p === 'fiche' || p === 'journal' ? { name: 'compte', param: p } : { name: 'agir', param: p && p !== 'agir' ? p : null };
      break;
    case 'tresor':
      to = p === 'fournisseurs' || p === 'registre' ? { name: 'compte', param: p } : { name: 'economie', param: null };
      break;
    case 'gazette':
      // Liens des notifications (V4.3) : #/gazette/taverne, #/gazette/agora, #/gazette/chuchotements
      to = p === 'taverne' ? { name: 'taverne', param: null } : p === 'agora' || p === 'chuchotements' ? { name: 'taverne', param: p } : { name: 'gazette', param: null };
      break;
    case 'agora':
      to = p === 'initiatives' || p === 'votes' ? { name: 'agora', param: null } : route;
      break;
    case 'taverne':
      to = p === 'place' || p === 'taverne' ? { name: 'taverne', param: null } : route;
      break;
    case 'compte':
      to = p && (ACCOUNT_PAGES as readonly string[]).includes(p) ? route : { name: 'compte', param: 'fiche' };
      break;
    default:
      to = KNOWN.has(route.name) ? route : DEFAULT_ROUTE;
  }
  return same(to, route) ? null : to;
}

/** Route effective (après redirection). */
export function resolveRoute(route: Route): Route {
  return redirectOf(route) ?? route;
}

/** Onglet de la barre du bas allumé pour un écran (null : écran du menu du compte). */
export function tabOf(name: string): TabId | null {
  switch (name) {
    case 'hameau':
    case 'agir':
      return 'hameau';
    case 'economie':
      return 'economie';
    case 'villageois':
      return 'villageois';
    case 'agora':
    case 'duel':
      return 'agora';
    case 'taverne':
    case 'gazette':
      return 'taverne';
    case 'compte':
    case 'admin':
      return null;
    default:
      return 'aujourdhui';
  }
}

// ── Sous-onglets de l'Agora, débloqués par Acte ──────────────────────────────

export type AgoraTab = 'votes' | 'immigration' | 'societes' | 'tribunal' | 'constitution' | 'duels';

export interface AgoraTabView {
  id: AgoraTab;
  label: string;
  /** Pas encore ouvert à cet Acte : affiché grisé avec un cadenas. */
  locked: boolean;
  /** Quand il s'ouvre (si verrouillé). */
  unlock: string | null;
  /** Pastille : seulement ce qui demande votre action. */
  badge: number;
}

export interface AgoraBadges {
  votes?: number;
  immigration?: number;
  societes?: number;
  tribunal?: number;
  constitution?: number;
  duels?: number;
}

/** Acte d'ouverture de chaque sous-onglet (la Constitution se rédige à l'Acte III, GDD §2). */
export const AGORA_TAB_ACT: Record<AgoraTab, number> = { votes: 1, immigration: 1, societes: 1, tribunal: 1, constitution: 3, duels: 1 };

const AGORA_LABEL: Record<AgoraTab, string> = { votes: 'Scrutins', immigration: 'Immigration', societes: 'Sociétés', tribunal: 'Tribunal', constitution: 'Constitution', duels: 'Duels' };

/** Ordre et état des sous-onglets. Un sous-onglet verrouillé reste visible s'il porte déjà un scrutin. */
export function agoraTabs(act: number, badges: AgoraBadges = {}): AgoraTabView[] {
  return (Object.keys(AGORA_LABEL) as AgoraTab[]).map((id) => {
    const badge = badges[id] ?? 0;
    const locked = act < AGORA_TAB_ACT[id] && badge === 0;
    return { id, label: locked ? `🔒 ${AGORA_LABEL[id]}` : AGORA_LABEL[id], locked, unlock: locked ? `Ouvre à l'Acte ${['', 'I', 'II', 'III'][AGORA_TAB_ACT[id]]}` : null, badge };
  });
}

/** Sous-onglet de l'Agora lu dans l'adresse (#/agora/duels), « Scrutins » par défaut. */
export function agoraTabOfParam(param: string | null): AgoraTab {
  return param && (Object.keys(AGORA_LABEL) as string[]).includes(param) ? (param as AgoraTab) : 'votes';
}
