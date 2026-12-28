/**
 * « Tout récolter » (V8.9) : prime du jour, coffre du village, coffre privé et récoltes mûres en un
 * geste. Aucune règle nouvelle : chaque étape rejoue une action existante du moteur, l'une après
 * l'autre ; si l'une échoue, les autres passent quand même. La confession reste à part (elle peut
 * imposer une pénitence).
 * Pur (aucun DOM) : testé dans tests/app/harvestAll.test.ts.
 */
import { dailyBonusQuote, dayKey } from '../engine.ts';
import type { ActionInput, GameData, OpResponse } from '../api/types.ts';
import { businessView } from './business.ts';
import { commonsView } from './commons.ts';
import { domainView } from './domain.ts';

export type HarvestKey = 'bonus' | 'village' | 'private' | 'field';

export interface HarvestStep {
  key: HarvestKey;
  emoji: string;
  label: string;
  /** Ce que l'étape rapporte, en quelques mots. */
  gain: string;
  /** Part versée sur l'épargne du joueur (€). */
  mine: number;
  /** Part versée à la caisse du village (€). */
  village: number;
  code: string;
}

export interface HarvestPlan {
  steps: HarvestStep[];
  mine: number;
  village: number;
  /** Assez à prendre pour montrer le bouton (sinon il reviendrait à chaque minute pour quelques euros). */
  worth: boolean;
  /** Récolte laissée au champ, et pourquoi (grenier trop petit : la ramasser en perdrait une partie). */
  held: string | null;
}

export interface HarvestResult {
  step: HarvestStep;
  ok: boolean;
  text: string;
}

/** Clés du fil « Aujourd'hui » que le bouton remplace. */
export const HARVEST_FEED_KEYS: Record<HarvestKey, string> = {
  bonus: 'prio:bonus:daily',
  village: 'prio:commons:collect',
  private: 'prio:business:collect',
  field: 'prio:domain:harvest',
};

/** En dessous, un coffre ne vaut pas la peine d'être annoncé (il se remplit chaque seconde). */
export const HARVEST_MIN_EUR = 1;

/** Coffre assez rempli pour montrer le bouton à lui seul. */
export const HARVEST_WORTH_PCT = 0.25;

const cents = (n: number) => Math.round(n * 100) / 100;
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;

type Data = Pick<GameData, 'village' | 'players' | 'me'> & Partial<Pick<GameData, 'structures'>>;

export function harvestPlan(data: Data, now: Date): HarvestPlan {
  const steps: HarvestStep[] = [];
  let held: string | null = null;

  const bonus = dailyBonusQuote(data.village as never, data.me.id, dayKey(now));
  if (!bonus.claimed) {
    steps.push({ key: 'bonus', emoji: '🎁', label: 'Prime du jour', gain: `+${euros(bonus.eur)}`, mine: bonus.eur, village: 0, code: 'claim_daily_bonus' });
  }

  const commons = commonsView(data, now);
  if (!commons.collectBlocked && (commons.vault.amount >= HARVEST_MIN_EUR || !commons.daily.claimed)) {
    const mine = cents(commons.vault.myShare + (commons.daily.claimed ? 0 : commons.daily.eur));
    steps.push({ key: 'village', emoji: '🏦', label: 'Coffre du village', gain: `+${euros(mine)}, et ${euros(commons.vault.toTreasury)} à la caisse`, mine, village: commons.vault.toTreasury, code: 'collect_village_vault' });
  }

  const biz = businessView(data, data.me.id, now);
  if (biz.owned.length > 0 && biz.vault.net >= HARVEST_MIN_EUR) {
    steps.push({ key: 'private', emoji: '💰', label: 'Coffre privé', gain: `+${euros(biz.vault.net)}`, mine: biz.vault.net, village: cents(biz.vault.amount - biz.vault.net), code: 'collect_business' });
  }

  const domain = domainView(data, data.me.id, now);
  if (domain.ready > 0) {
    if (domain.harvest.overflow > 0) held = 'Grenier trop petit : vendez-le d’abord (Économie → Moi), la récolte vous attend au champ.';
    else steps.push({ key: 'field', emoji: '🧺', label: 'Récoltes mûres', gain: `${domain.ready} parcelle${domain.ready > 1 ? 's' : ''} au grenier`, mine: 0, village: 0, code: 'harvest_field' });
  }

  const worth = steps.some((s) =>
    s.key === 'village' ? !commons.daily.claimed || commons.vault.pct >= HARVEST_WORTH_PCT : s.key === 'private' ? biz.vault.pct >= HARVEST_WORTH_PCT : true,
  );
  return { steps, worth, mine: cents(steps.reduce((a, s) => a + s.mine, 0)), village: cents(steps.reduce((a, s) => a + s.village, 0)), held };
}

/** Joue les étapes une par une (l'état du serveur change à chaque action) ; un échec n'arrête rien. */
export async function runHarvest(steps: readonly HarvestStep[], act: (input: ActionInput) => Promise<OpResponse>): Promise<HarvestResult[]> {
  const out: HarvestResult[] = [];
  for (const step of steps) {
    try {
      const r = await act({ action_code: step.code });
      out.push({ step, ok: r.ok, text: r.ok ? r.narrative ?? 'C’est fait.' : r.error ?? 'Action refusée.' });
    } catch (e) {
      out.push({ step, ok: false, text: e instanceof Error ? e.message : String(e) });
    }
  }
  return out;
}
