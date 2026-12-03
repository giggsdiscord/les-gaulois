// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/autopilot.ts
/**
 * Gestion automatique (V6.4, GDD §5.14) : par défaut, le hameau gère seul trois corvées de fond —
 * affecter les résidents sans poste, acheter le bois qui manque pour chauffer la nuit, entretenir la
 * bâtisse la plus usée. Chaque domaine peut être repris en main (« je gère moi-même ») par l'action
 * `set_auto_management` ; l'état vit dans `life.auto` (absent = automatique) et le bilan de la nuit
 * dans `life.auto_last`.
 *
 * Ordre dans `closeDay` : `autoAssignResidents` avant le travail des résidents, `autoBuyHeatingWood`
 * juste avant le chauffage (le bois des bûcherons compte), `autoUpkeep` après l'usure.
 */
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { deliverySurchargeFactor } from './formulas.ts';
import { ensureLife, heatingNeed, lifeOf } from './life.ts';
import { money, stock } from './math.ts';
import { firstName } from './personality.ts';
import { residents, structureByCode } from './population.ts';
import { wornStructures } from './upkeep.ts';
import { BUILDING_KINDS, forestBan } from './work.ts';
import type { AutoNight, EngineEffects, GameSnapshot, Migrant, Player, VillageState } from './types.ts';

export function autoDomain(id: unknown): C.AutoDomainDef | undefined {
  return C.AUTO_DOMAINS.find((d) => d.id === id);
}

/** Le domaine est-il géré automatiquement ? (vrai par défaut) */
export function autoEnabled(v: Pick<VillageState, 'life'>, domain: C.AutoDomain): boolean {
  return lifeOf(v).auto?.[domain] !== false;
}

/** Bilan de la nuit en cours de calcul (remis à neuf pour chaque jour écoulé). */
function nightOf(v: VillageState, day: string): AutoNight {
  const life = ensureLife(v);
  if (!life.auto_last || life.auto_last.day !== day) {
    life.auto_last = { day, assigned: [], wood_bought: 0, wood_eur: 0, upkeep: null, missing: [] };
  }
  return life.auto_last;
}

// ---------------------------------------------------------------------------
// Résidents
// ---------------------------------------------------------------------------
export interface AutoPostLine {
  migrant_id: string;
  post: C.WorkPostCode;
}

/** Résidents que la gestion automatique peut affecter : au hameau, sans poste ni employeur privé. */
function idleResidents(s: GameSnapshot): Migrant[] {
  return residents(s)
    .filter((m) => !m.work_post && !m.private_employer_id)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Poste le plus utile pour le prochain résident, selon les comptes déjà faits (null : aucun besoin).
 * Ordre : bois s'il fait froid et que la réserve est courte, potager (un par 100 m²), chantier
 * (bâtisses à finir, réparer ou entretenir), pâturage (un par 10 bêtes), piste, réseau d'eau, forge.
 */
function nextNeededPost(s: GameSnapshot, count: Record<C.WorkPostCode, number>): C.WorkPostCode | null {
  const v = s.village;
  const banned = forestBan(v) !== null;
  const heat = heatingNeed(s);
  // Un bûcheron si la réserve est courte, deux s'il reste moins de deux nuits de bois
  const forestCap = v.wood_stock < heat.wood * 2 ? C.AUTO_POST_CAP : 1;
  if (!banned && heat.wood > 0 && v.wood_stock < heat.wood * C.AUTO_WOOD_NIGHTS && count.forest < forestCap) return 'forest';
  if (count.garden < Math.floor(v.garden_area_m2 / C.RESIDENT_GARDEN_M2_PER_WORKER)) return 'garden';
  const sites = s.structures.some(
    (st) => BUILDING_KINDS.includes(st.kind) && !st.eco_veto_active && (st.status === 'in_progress' || st.status === 'damaged'),
  );
  if ((sites || wornStructures(s, C.RESIDENT_MAINTAIN_BELOW).length > 0) && v.stone_stock >= 1 && count.construction < C.AUTO_POST_CAP) return 'construction';
  if (count.pasture < Math.ceil(Math.max(0, v.livestock_count) / 10)) return 'pasture';
  if (v.track_condition_pct < C.AUTO_REPAIR_BELOW && count.track === 0) return 'track';
  if (v.water_network_condition_pct < C.AUTO_REPAIR_BELOW && count.water === 0) return 'water';
  if (structureByCode(s, 'cal_ferrer')?.status === 'operational' && (v.tools_wear_pct > 10 || v.scrap_stock >= 1) && count.forge === 0) return 'forge';
  return null;
}

/** Affectations que ferait la gestion automatique (calcul pur, réutilisé par l'interface). */
export function planAutoPosts(s: GameSnapshot): AutoPostLine[] {
  const idle = idleResidents(s);
  if (idle.length === 0) return [];
  const count = Object.fromEntries(C.WORK_POSTS.map((p) => [p.code, 0])) as Record<C.WorkPostCode, number>;
  for (const m of residents(s)) {
    const p = C.WORK_POSTS.find((x) => x.code === m.work_post);
    if (p) count[p.code] += 1;
  }
  const out: AutoPostLine[] = [];
  const left = [...idle];
  while (left.length > 0) {
    // Plus de besoin précis : le reste va au bois (ou au chantier si Ely interdit les coupes)
    const post = nextNeededPost(s, count) ?? (forestBan(s.village) ? 'construction' : 'forest');
    const def = C.WORK_POSTS.find((p) => p.code === post)!;
    const i = Math.max(0, left.findIndex((m) => def.specialties.includes(m.specialty_code)));
    const [m] = left.splice(i, 1);
    out.push({ migrant_id: m.id, post });
    count[post] += 1;
  }
  return out;
}

/** Met au travail les résidents sans poste (avant le travail de la nuit). */
export function autoAssignResidents(s: GameSnapshot, day: string): number {
  if (!autoEnabled(s.village, 'residents')) return 0;
  const plan = planAutoPosts(s);
  if (plan.length === 0) return 0;
  const night = nightOf(s.village, day);
  for (const line of plan) {
    const m = s.migrants.find((x) => x.id === line.migrant_id);
    if (!m) continue;
    m.work_post = line.post;
    night.assigned.push({ migrant_id: m.id, name: firstName(m), post: line.post });
  }
  return plan.length;
}

// ---------------------------------------------------------------------------
// Chauffage
// ---------------------------------------------------------------------------
export interface AutoWoodPlan {
  /** Stères qui manquent pour chauffer cette nuit. */
  missing: number;
  /** Stères achetables sans passer sous le plancher de caisse. */
  bought: number;
  eur: number;
}

/** Prix d'un stère livré (surcoût de la piste compris). */
export function autoWoodPrice(v: VillageState): number {
  return money(C.AUTO_WOOD_EUR * deliverySurchargeFactor(v));
}

/** Bois à acheter pour la nuit (calcul pur). */
export function planAutoWood(s: GameSnapshot): AutoWoodPlan {
  const v = s.village;
  const need = heatingNeed(s).wood;
  const missing = Math.max(0, Math.ceil(need - v.wood_stock));
  if (missing === 0) return { missing: 0, bought: 0, eur: 0 };
  const unit = autoWoodPrice(v);
  const budget = Math.max(0, v.treasury_eur - C.AUTO_TREASURY_FLOOR);
  const bought = unit > 0 ? Math.min(missing, Math.floor(budget / unit)) : missing;
  return { missing, bought, eur: money(bought * unit) };
}

/** Achète le bois qui manque pour chauffer cette nuit (juste avant `processHeating`). */
export function autoBuyHeatingWood(s: GameSnapshot, fx: EngineEffects, day: string): number {
  const v = s.village;
  if (!autoEnabled(v, 'heating')) return 0;
  const plan = planAutoWood(s);
  if (plan.missing === 0) return 0;
  const night = nightOf(v, day);
  if (plan.bought > 0) {
    v.wood_stock = stock(v.wood_stock + plan.bought);
    v.treasury_eur = money(v.treasury_eur - plan.eur);
    night.wood_bought = plan.bought;
    night.wood_eur = plan.eur;
    pushLedger(fx, s, { account: 'treasury', amount_eur: -plan.eur, label: `Bois de chauffage livré (${plan.bought} stères, gestion automatique)`, category: 'supplies', supplier: 'Gedimat' });
  }
  if (plan.bought < plan.missing) night.missing.push(`bois : caisse trop basse pour ${plan.missing - plan.bought} stère${plan.missing - plan.bought > 1 ? 's' : ''}`);
  return plan.bought;
}

// ---------------------------------------------------------------------------
// Entretien
// ---------------------------------------------------------------------------
/** Entretient la bâtisse la plus usée sous le seuil, une par nuit (après l'usure). */
export function autoUpkeep(s: GameSnapshot, day: string): string | null {
  const v = s.village;
  if (!autoEnabled(v, 'upkeep')) return null;
  const st = wornStructures(s, C.AUTO_UPKEEP_BELOW).find((x) => !x.eco_veto_active);
  if (!st) return null;
  const night = nightOf(v, day);
  if (v.stone_stock < C.MAINTAIN_STONE || v.iron_stock < C.MAINTAIN_IRON) {
    night.missing.push(`entretien de « ${st.name} » : il faut ${C.MAINTAIN_STONE} pierres et ${C.MAINTAIN_IRON} fer`);
    return null;
  }
  v.stone_stock = stock(v.stone_stock - C.MAINTAIN_STONE);
  v.iron_stock = stock(v.iron_stock - C.MAINTAIN_IRON);
  const before = st.condition_pct;
  st.condition_pct = Math.min(100, st.condition_pct + C.AUTO_UPKEEP_POINTS);
  night.upkeep = { structure_id: st.id, name: st.name, gain: st.condition_pct - before };
  return st.id;
}

// ---------------------------------------------------------------------------
// Réglage
// ---------------------------------------------------------------------------
/** Lit le réglage demandé : `on` vaut vrai / faux (booléen ou « on » / « off »). */
export function parseAutoSetting(params: Record<string, unknown> | undefined): { domain: C.AutoDomainDef; on: boolean } | string {
  const domain = autoDomain(params?.domain);
  if (!domain) return 'Choisissez quoi régler : résidents, chauffage ou entretien.';
  const raw = params?.on;
  const on = raw === true || raw === 'on' || raw === 'true' ? true : raw === false || raw === 'off' || raw === 'false' ? false : null;
  if (on === null) return 'Choisissez « automatique » ou « je gère moi-même ».';
  return { domain, on };
}

/** Raison de refus du réglage (null : possible). */
export function autoSettingBlocker(v: Pick<VillageState, 'life'>, params: Record<string, unknown> | undefined): string | null {
  const parsed = parseAutoSetting(params);
  if (typeof parsed === 'string') return parsed;
  if (autoEnabled(v, parsed.domain.id) === parsed.on) {
    return parsed.on ? `${parsed.domain.label} : déjà en gestion automatique.` : `${parsed.domain.label} : vous le gérez déjà vous-mêmes.`;
  }
  return null;
}

/** Applique le réglage (action `set_auto_management`) ; lève une Error si refusé. */
export function setAutoManagement(s: GameSnapshot, fx: EngineEffects, actor: Player, params: Record<string, unknown> | undefined): string {
  const blocker = autoSettingBlocker(s.village, params);
  if (blocker) throw new Error(blocker);
  const { domain, on } = parseAutoSetting(params) as { domain: C.AutoDomainDef; on: boolean };
  const life = ensureLife(s.village);
  const auto = { ...(life.auto ?? {}) };
  if (on) delete auto[domain.id];
  else auto[domain.id] = false;
  life.auto = auto;
  pushEvent(fx, s, {
    event_type: 'auto_setting',
    title: on ? `${domain.icon} ${domain.label} : gestion automatique` : `${domain.icon} ${domain.label} : géré à la main`,
    body: on ? `${actor.display_name} confie « ${domain.label.toLowerCase()} » à la gestion automatique. ${domain.auto}` : `${actor.display_name} reprend « ${domain.label.toLowerCase()} » en main. ${domain.manual}`,
    data: { domain: domain.id, on },
  });
  return on ? `${domain.icon} ${domain.label} : le hameau s'en charge désormais.` : `${domain.icon} ${domain.label} : vous gérez vous-mêmes désormais.`;
}
