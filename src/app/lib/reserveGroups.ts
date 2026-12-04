/**
 * Quatre réserves visibles (V6.4, simplification) : Vivres, Matériaux, Électricité, Argent.
 * Chaque tuile résume un groupe de réserves du rapport détaillé (`reserveReport`, V4.6) ; un appui
 * ouvre la fiche du groupe, puis le détail de chaque réserve. « Électricité » et non « Énergie » :
 * à l'écran, « ⚡ énergie » désigne les points d'action du joueur depuis la V6.3.
 * Pur (aucun DOM) : testé dans tests/app/reserveGroups.test.ts.
 */
import { businessesOf, constants as C, lifeOf, planAutoWood, totalRate, type GameSnapshot, type VillageState } from '../engine.ts';
import { energyOf, reserveReport, type ReserveData, type ReserveLine, type ReserveSource } from './reserves.ts';
import { actorsOf } from './priorities.ts';
import { ENERGY_LABEL } from './labels.ts';
import { eur, num } from './format.ts';

export type ReserveGroupId = 'vivres' | 'materiaux' | 'electricite' | 'argent';

export interface ReserveGroup {
  id: ReserveGroupId;
  emoji: string;
  label: string;
  /** Valeur principale de la tuile. */
  headline: string;
  /** Ligne courte sous la valeur (durée, rythme). */
  sub: string;
  /** Une réserve du groupe manque. */
  low: boolean;
  /** Une réserve du groupe tient moins d'une semaine. */
  warn: boolean;
  lines: ReserveLine[];
}

/** Réserves du rapport détaillé rangées dans chaque groupe (chaque clé dans un seul groupe). */
export const GROUP_KEYS: Record<ReserveGroupId, readonly string[]> = {
  vivres: ['food', 'tomatoes', 'livestock', 'cheese', 'plums', 'ratafia', 'honey', 'medicine'],
  materiaux: ['wood', 'stone', 'iron', 'scrap', 'tools'],
  electricite: ['power', 'fuel'],
  argent: ['treasury', 'fund', 'purse', 'debt'],
};

const GROUP_DEF: Record<ReserveGroupId, { emoji: string; label: string }> = {
  vivres: { emoji: '🥖', label: 'Vivres' },
  materiaux: { emoji: '🪵', label: 'Matériaux' },
  electricite: { emoji: '💡', label: 'Électricité' },
  argent: { emoji: '💶', label: 'Argent' },
};

const daysText = (l: ReserveLine | undefined) => (l && l.daysLeft !== null ? `≈ ${l.daysLeft} j` : l?.rate ?? '');

/** Réserve la plus pressante (manque, puis moins de jours). */
function mostPressing(lines: ReserveLine[]): ReserveLine | undefined {
  return [...lines]
    .filter((l) => l.low || (l.daysLeft !== null && l.key !== 'tools'))
    .sort((a, b) => Number(b.low) - Number(a.low) || (a.daysLeft ?? 999) - (b.daysLeft ?? 999))[0];
}

/** Lignes « Électricité » et « Argent » qui n'existent pas dans le rapport détaillé. */
function extraLines(data: ReserveData): ReserveLine[] {
  const v = data.village;
  const act = (code: string, label: string, detail: string, preset?: ReserveSource['preset']): ReserveSource => ({ label, detail, actionCode: code, preset, ...actorsOf(code, data) });
  const energy = energyOf(data);
  const surplus = Math.round(energy.surplusKwh * 10) / 10;
  const life = lifeOf(v);
  const income = life.income_last?.eur ?? 0;
  const autoWood = planAutoWood({ village: v, structures: data.structures } as unknown as GameSnapshot);
  const power: ReserveLine = {
    key: 'power', emoji: '💡', label: 'Électricité', amount: v.energy_tier, display: ENERGY_LABEL[v.energy_tier] ?? `palier ${v.energy_tier}`,
    perDay: null,
    rate: v.energy_tier === 1 ? 'pas de courant' : surplus >= 0 ? `+${num(surplus)} kWh / jour` : `−${num(-surplus)} kWh / jour`,
    daysLeft: null, low: v.energy_tier > 1 && surplus < 0,
    daily: [
      v.energy_tier === 1
        ? 'Bougies et lampes frontales : pas de courant au hameau.'
        : `Production ${num(Math.round(energy.productionKwh))} kWh, consommation ${num(Math.round(energy.consumptionKwh))} kWh par jour (palier ${v.energy_tier}/5).`,
    ],
    uses: ['Éclairage et moral, chambre froide, forge et bâtiments raccordés ; l\'Acte I demande l\'électricité au hameau (palier 2).'],
    // Le palier suivant seulement
    sources:
      v.energy_tier === 1
        ? [act('install_generator', 'Installer le groupe électrogène (palier 2)', 'Le premier courant du hameau.')]
        : v.energy_tier === 2
          ? [act('build_power_line', 'Raccorder au réseau aérien (palier 3)', 'Plus de gasoil à acheter.')]
          : v.energy_tier === 3
            ? [act('build_dam', 'Micro-barrage (palier 4)', 'Électricité verte.'), act('build_solar', 'Champ solaire (palier 4)', 'Électricité verte.')]
            : [],
  };
  const treasury: ReserveLine = {
    key: 'treasury', emoji: '💶', label: 'Caisse commune', amount: v.treasury_eur, display: eur(v.treasury_eur),
    perDay: income || null, rate: income > 0 ? `+${eur(income)} la nuit dernière` : 'revenus à lancer',
    daysLeft: null, low: v.treasury_eur < 500,
    daily: [
      income > 0 ? `Installations et commandes : ${eur(income)} la nuit dernière.` : 'Aucune installation ni commande n\'a rapporté la nuit dernière.',
      autoWood.missing > 0 ? `Chauffage : la gestion automatique achètera ${autoWood.bought} stère(s) cette nuit (${eur(autoWood.eur)}).` : 'Chauffage : pas d\'achat de bois prévu cette nuit.',
    ],
    uses: ['Achats chez les fournisseurs, chantiers, charges des installations, échéances de l\'emprunt.', `La gestion automatique ne la fait jamais passer sous ${eur(C.AUTO_TREASURY_FLOOR)}.`],
    sources: [
      act('market_sell_all', 'Tout vendre au marché', 'Tous les surplus d’un coup, au prix du jour.'),
      act('market_sale', 'Vendre au marché d\'Organyà', 'Tomates, bois, conserves, fromage ; +30 % le samedi.'),
      act('sign_order', 'Signer une commande régulière', 'Livrée chaque nuit, mieux payée qu\'au marché.'),
      act('setup_install', 'Monter une installation', 'Rapporte seule chaque nuit (Économie).'),
      act('paid_service', 'Rendre un service payant', 'Payé comptant.'),
    ],
  };
  const fund: ReserveLine = {
    key: 'fund', emoji: '🏦', label: 'Fonds souverain', amount: v.sovereign_fund_eur, display: eur(v.sovereign_fund_eur),
    perDay: null, rate: 'liquidités', daysLeft: null, low: false,
    daily: ['Liquidités du fonds (les ETF sont dans Économie → Fonds souverain).'],
    uses: ['Réserve de long terme du hameau ; placée en Bourse à partir de l\'Acte II.'],
    sources: [act('transfer_sovereign_fund', 'Verser au fonds', 'Depuis la caisse commune.')],
  };
  // Recette des entreprises privées (V6.6)
  const bizRate = totalRate(businessesOf(v as unknown as VillageState, data.me.id));
  const purse: ReserveLine = {
    key: 'purse', emoji: '👛', label: 'Votre bourse', amount: data.me.private_wealth_eur, display: eur(data.me.private_wealth_eur),
    perDay: bizRate > 0 ? Math.round(bizRate * 24 * 100) / 100 : null, rate: bizRate > 0 ? `+${eur(bizRate * 24)} / jour (entreprises)` : 'argent privé', daysLeft: null, low: false,
    daily: ['Votre argent à vous, hors caisse commune.', ...(bizRate > 0 ? [`Vos entreprises remplissent votre coffre : ${eur(bizRate)} par heure (à relever dans Économie).`] : [])],
    uses: ['Votre domaine, votre maison, vos entreprises ; embaucher un intendant.'],
    sources: [
      act('collect_business', 'Relever mon coffre', 'Les recettes de vos entreprises.'),
      act('open_business', 'Ouvrir une entreprise', 'Elle rapporte chaque heure, même pendant votre absence.'),
      act('sell_produce', 'Vendre ma récolte', 'Au cours du jour.'),
      act('claim_daily_bonus', 'Toucher ma prime du jour', 'Chaque jour, plus si la série continue.'),
    ],
  };
  const debt: ReserveLine = {
    key: 'debt', emoji: '🏚️', label: 'Emprunt restant', amount: v.land_debt_eur, display: eur(v.land_debt_eur),
    perDay: null, rate: 'à rembourser', daysLeft: null, low: false,
    daily: ['Échéance prélevée chaque semaine ; les objectifs d\'Acte en effacent une partie.'],
    uses: ['Un des 6 piliers de l\'autonomie : moins de dette, plus d\'autonomie.'],
    sources: [act('pay_land_debt', 'Rembourser par anticipation', 'Depuis la caisse commune.')],
  };
  return [power, treasury, fund, purse, debt];
}

/** Les quatre réserves du hameau, avec leurs lignes de détail. */
export function reserveGroups(data: ReserveData, now: Date): ReserveGroup[] {
  const all = [...reserveReport(data, now), ...extraLines(data)];
  const byKey = new Map(all.map((l) => [l.key, l]));
  const v = data.village;
  return (Object.keys(GROUP_KEYS) as ReserveGroupId[]).map((id) => {
    const lines = GROUP_KEYS[id].map((k) => byKey.get(k)).filter((l): l is ReserveLine => l !== undefined);
    const low = lines.some((l) => l.low);
    const warn = low || lines.some((l) => l.daysLeft !== null && l.key !== 'tools' && l.daysLeft < 7);
    const pressing = mostPressing(lines);
    let headline = '';
    let sub = '';
    if (id === 'vivres') {
      const food = byKey.get('food');
      headline = `${food?.display ?? '—'} rations`;
      sub = pressing && pressing.key !== 'food' && (pressing.low || (pressing.daysLeft ?? 99) < 7) ? `${pressing.label} : ${daysText(pressing)}` : daysText(food) || 'stable';
    } else if (id === 'materiaux') {
      headline = `${num(Math.floor(v.wood_stock))} bois`;
      sub = pressing ? `${pressing.label} : ${daysText(pressing)}` : `${num(Math.floor(v.stone_stock))} pierres · ${num(Math.floor(v.iron_stock))} fer`;
    } else if (id === 'electricite') {
      const power = byKey.get('power');
      const fuel = byKey.get('fuel');
      headline = power?.display ?? '—';
      sub = fuel && fuel.daysLeft !== null ? `gasoil ${daysText(fuel)}` : power?.rate ?? '';
    } else {
      headline = eur(v.treasury_eur);
      sub = byKey.get('treasury')?.rate ?? '';
    }
    return { id, ...GROUP_DEF[id], headline, sub, low, warn, lines };
  });
}
