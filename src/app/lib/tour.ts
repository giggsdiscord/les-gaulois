/**
 * Petite visite guidée à la première connexion (V6.3) : une étape par onglet, puis le menu du
 * compte. Vue une fois par joueur et par téléphone (localStorage). Pur : testé dans tests/app/navigation.test.ts.
 */
import { TABS, type TabId } from './navigation.ts';

export interface TourStep {
  key: string;
  emoji: string;
  title: string;
  text: string;
  /** Onglet à allumer pendant l'étape (null : ni l'un ni l'autre). */
  tab: TabId | null;
}

export const TOUR_VERSION = 1;

export function tourKey(playerId: string): string {
  return `les-gaulois-tour-v${TOUR_VERSION}:${playerId}`;
}

export function tourSteps(): TourStep[] {
  return [
    {
      key: 'welcome',
      emoji: '👋',
      title: 'Bienvenue au hameau',
      text: 'Le but : rendre le hameau autonome, puis en faire un vrai micro-État. Chaque jour, vous avez ⚡ 3 d’énergie (points d’action) à dépenser ; elle revient chaque nuit.',
      tab: null,
    },
    ...TABS.map((t) => ({ key: t.id, emoji: t.emoji, title: t.label, text: t.summary, tab: t.id })),
    {
      key: 'account',
      emoji: '🧾',
      title: 'Votre avatar, en haut à droite',
      text: 'Ma fiche (santé, patrimoine, délégation), mon journal, les fournisseurs, les registres, les notifications et le code PIN.',
      tab: null,
    },
  ];
}

/** La visite s'affiche si elle n'a jamais été vue sur ce téléphone par ce joueur. */
export function shouldShowTour(stored: string | null): boolean {
  return stored === null;
}
