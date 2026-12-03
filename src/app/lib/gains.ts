/**
 * Retours visuels après une action (V6.3) : ce qui a bougé entre l'état d'avant et d'après
 * (« +12 🍅 », « −300 € »), en quelques pastilles. Pur (aucun DOM) : testé dans tests/app/gains.test.ts.
 */
import type { PublicVillage } from '../api/types.ts';

export interface GainChip {
  key: string;
  text: string;
  positive: boolean;
}

/** `granary` : unités du grenier privé (Mon domaine, V6.5), facultatif. */
type Snap = { village: Pick<PublicVillage, GainField>; energy: number; wealth: number; granary?: number };

type GainField = 'food_rations' | 'tomatoes_stock' | 'wood_stock' | 'stone_stock' | 'iron_stock' | 'tools_stock' | 'medicine_stock' | 'livestock_count' | 'treasury_eur' | 'morale_pct' | 'autonomy_pct';

/** Grandeurs suivies, dans l'ordre d'affichage. `eur` : montant en euros ; `pct` : points de pourcentage. */
export const GAIN_FIELDS: readonly { field: GainField; emoji: string; unit?: 'eur' | 'pct'; label?: string }[] = [
  { field: 'food_rations', emoji: '🥖' },
  { field: 'tomatoes_stock', emoji: '🍅' },
  { field: 'wood_stock', emoji: '🪵' },
  { field: 'stone_stock', emoji: '🪨' },
  { field: 'iron_stock', emoji: '⛓️' },
  { field: 'tools_stock', emoji: '🛠️' },
  { field: 'medicine_stock', emoji: '💊' },
  { field: 'livestock_count', emoji: '🐑' },
  { field: 'treasury_eur', emoji: '💰', unit: 'eur' },
  { field: 'morale_pct', emoji: '😊', unit: 'pct', label: 'moral' },
  { field: 'autonomy_pct', emoji: '📈', unit: 'pct', label: 'autonomie' },
];

export const GAIN_MAX_CHIPS = 4;

const sign = (n: number) => (n > 0 ? '+' : '−');
const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(Math.abs(n));

/** Pastilles « +12 🍅 » entre deux états ; l'énergie dépensée vient en dernier. */
export function gainsBetween(before: Snap, after: Snap): GainChip[] {
  const chips: GainChip[] = [];
  for (const g of GAIN_FIELDS) {
    const a = Number(before.village[g.field] ?? 0);
    const b = Number(after.village[g.field] ?? 0);
    const d = Math.round((b - a) * 10) / 10;
    // Petits arrondis du moteur : on ne montre que ce qui se voit
    if (g.unit === 'eur' ? Math.abs(d) < 1 : Math.abs(d) < 0.5) continue;
    const text = g.unit === 'eur' ? `${sign(d)}${fmt(Math.round(d))} € ${g.emoji}` : g.unit === 'pct' ? `${sign(d)}${fmt(d)} % ${g.label} ${g.emoji}` : `${sign(d)}${fmt(d)} ${g.emoji}`;
    chips.push({ key: g.field, text, positive: d > 0 });
  }
  const gr = Math.round((after.granary ?? 0) - (before.granary ?? 0));
  if (gr !== 0) chips.push({ key: 'granary', text: `${sign(gr)}${fmt(gr)} 🧺 grenier`, positive: gr > 0 });
  const w = Math.round(after.wealth - before.wealth);
  if (Math.abs(w) >= 1) chips.push({ key: 'wealth', text: `${sign(w)}${fmt(w)} € privés 👛`, positive: w > 0 });
  const shown = chips.slice(0, GAIN_MAX_CHIPS);
  const e = after.energy - before.energy;
  if (e !== 0) shown.push({ key: 'energy', text: `${sign(e)}${Math.abs(e)} ⚡`, positive: e > 0 });
  return shown;
}

/** Courte vibration de confirmation (ms), coupée si l'utilisateur réduit les animations. */
export function vibrationFor(chips: GainChip[], reducedMotion: boolean): number | null {
  if (reducedMotion || chips.length === 0) return null;
  return chips.some((c) => c.positive && c.key !== 'energy') ? 40 : 20;
}
