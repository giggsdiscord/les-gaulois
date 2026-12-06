// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/business.ts
/**
 * Argent facile & automatisation (V6.6) [GDD §5.16].
 *
 * - **Entreprises privées** des joueurs (boutique de la ferme, miellerie, bar, distillerie…, puis les
 *   revenus des vrais micro-États à l'Acte III : pièces de collection comme Saint-Marin, musée comme
 *   le Vatican, nom de domaine comme Tuvalu, banque comme le Liechtenstein, casino comme Monaco).
 *   Chacune verse une recette **par heure réelle** dans le **coffre** du joueur ; le coffre se remplit
 *   tout seul pendant l'absence, jusqu'à un **plafond** (12 h de recette, relevé en améliorant le
 *   coffre) : il faut revenir le **relever** (taxe communale de 10 % vers la caisse).
 *   Niveaux : coût × 1,15 par niveau, recette × niveau, et **× 2 aux paliers** 10, 25 et 50.
 * - **Intendant** : embauché sur l'argent privé, payé chaque lundi ; chaque nuit il relève le coffre,
 *   ramasse le champ, ressème la même culture, vend le grenier quand le cours est bon et, si on le
 *   lui demande, réinvestit dans l'amélioration la moins chère.
 *
 * Pas de Bourse du hameau (refusée par l'utilisateur) : les entreprises n'ont pas de parts.
 * État : `village_state.life.businesses` (joueur → entreprises) et `life.stewards_last`. Aucune migration.
 * Le coffre se calcule à la lecture depuis l'horodatage `vault_at` (jamais `Date.now()`).
 */
import { addDaysToKey, dayKey } from './calendar.ts';
import * as C from './constants.ts';
import { domainOf, findCrop, granaryCapacity, granaryUsed, harvestField, planHarvest, plantCrops, produceDayFactor, sellProduce } from './domain.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { dailyFoodConsumption } from './formulas.ts';
import { ensureLife, lifeOf, sovereignAct } from './life.ts';
import { businessTaxPct } from './commons.ts';
import { money } from './math.ts';
import { activePlayers } from './population.ts';
import type { EngineEffects, GameSnapshot, Player, PlayerBusinesses, StewardNight, VillageState } from './types.ts';

const HOUR_MS = 3_600_000;
type BizVillage = Pick<VillageState, 'life'>;
type ActView = Pick<GameSnapshot, 'village' | 'players'>;

export function findBusiness(id: unknown): C.BusinessDef | undefined {
  return typeof id === 'string' ? C.BUSINESSES.find((b) => b.id === id) : undefined;
}

export function vaultDef(level: number): (typeof C.VAULT_LEVELS)[number] {
  return C.VAULT_LEVELS[Math.min(C.VAULT_LEVELS.length, Math.max(1, level)) - 1]!;
}

function actOf(s: Pick<GameSnapshot, 'village'>): number {
  return sovereignAct(s.village);
}

/** Entreprises d'un joueur, normalisées (rien si absent). */
// ---------------------------------------------------------------------------
// Prime du jour (V7.0) : revenir chaque jour rapporte de plus en plus
// ---------------------------------------------------------------------------
export interface DailyBonusQuote {
  /** Déjà réclamée aujourd'hui. */
  claimed: boolean;
  /** Série si on la réclame maintenant (ou série actuelle si déjà réclamée). */
  streak: number;
  eur: number;
  /** Prime de demain si la série continue. */
  tomorrowEur: number;
}

function bonusFor(streak: number, act: number): number {
  const n = Math.min(C.DAILY_BONUS_MAX_STREAK, Math.max(1, streak));
  return money((C.DAILY_BONUS_BASE_EUR + (n - 1) * C.DAILY_BONUS_STEP_EUR) * Math.max(1, act));
}

export function dailyBonusQuote(v: Pick<VillageState, 'life' | 'act_number'>, playerId: string, day: string): DailyBonusQuote {
  const last = lifeOf(v).daily_bonus?.[playerId];
  const act = sovereignAct(v);
  if (last?.day === day) return { claimed: true, streak: last.streak, eur: bonusFor(last.streak, act), tomorrowEur: bonusFor(last.streak + 1, act) };
  const streak = last && last.day === addDaysToKey(day, -1) ? last.streak + 1 : 1;
  return { claimed: false, streak, eur: bonusFor(streak, act), tomorrowEur: bonusFor(streak + 1, act) };
}

export function claimDailyBonus(s: GameSnapshot, fx: EngineEffects, player: Player, now: Date): DailyBonusQuote {
  const day = dayKey(now);
  const q = dailyBonusQuote(s.village, player.id, day);
  if (q.claimed) throw new Error('Prime du jour déjà touchée : revenez demain !');
  const life = ensureLife(s.village);
  life.daily_bonus = { ...(life.daily_bonus ?? {}), [player.id]: { day, streak: q.streak } };
  player.private_wealth_eur = money(player.private_wealth_eur + q.eur);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: q.eur, label: `Prime du jour (série de ${q.streak} jour${q.streak > 1 ? 's' : ''})`, category: 'business', created_by: player.id });
  return q;
}

export function businessesOf(v: BizVillage, playerId: string): PlayerBusinesses {
  const raw = lifeOf(v).businesses?.[playerId];
  const owned: PlayerBusinesses['owned'] = {};
  for (const [id, b] of Object.entries(raw?.owned ?? {})) {
    const lvl = Math.floor(Number(b?.level));
    if (findBusiness(id) && Number.isFinite(lvl) && lvl >= 1) owned[id] = { level: Math.min(lvl, C.BUSINESS_MAX_LEVEL[C.BUSINESS_MAX_LEVEL.length - 1]!), since: String(b.since ?? '') };
  }
  const at = raw?.vault_at && Number.isFinite(new Date(raw.vault_at).getTime()) ? raw.vault_at : null;
  const st = raw?.steward;
  return {
    owned,
    vault_eur: money(Math.max(0, Number(raw?.vault_eur ?? 0) || 0)),
    vault_at: at,
    vault_level: Math.min(C.VAULT_LEVELS.length, Math.max(1, Math.floor(Number(raw?.vault_level ?? 1)) || 1)),
    collected_total_eur: money(Number(raw?.collected_total_eur ?? 0) || 0),
    steward: st && typeof st === 'object' ? { since: String(st.since ?? ''), reinvest: !!st.reinvest, ...(typeof st.crop === 'string' ? { crop: st.crop } : {}) } : null,
  };
}

/** Entreprises modifiables (normalisées puis écrites dans `life.businesses`). */
export function ensureBusinesses(v: VillageState, playerId: string): PlayerBusinesses {
  const life = ensureLife(v);
  const b = businessesOf(v, playerId);
  life.businesses = { ...(life.businesses ?? {}), [playerId]: b };
  return b;
}

// ---------------------------------------------------------------------------
// Courbes : recette × niveau, × 2 aux paliers ; coût × 1,15 par niveau
// ---------------------------------------------------------------------------
/** Multiplicateur des paliers atteints (×2 à 10, ×4 à 25, ×8 à 50). */
export function milestoneFactor(level: number): number {
  return Math.pow(C.BUSINESS_MILESTONE_FACTOR, C.BUSINESS_MILESTONES.filter((m) => level >= m).length);
}

/** Prochain palier (null : tous atteints). */
export function nextMilestone(level: number): number | null {
  return C.BUSINESS_MILESTONES.find((m) => m > level) ?? null;
}

/** Recette par heure d'une entreprise à ce niveau. */
export function businessRate(def: C.BusinessDef, level: number): number {
  return Math.round(def.eur_per_hour * level * milestoneFactor(level) * 100) / 100;
}

/** Prix pour passer du niveau `level` au suivant. */
export function businessLevelCost(def: C.BusinessDef, level: number): number {
  return Math.round(def.cost_eur * Math.pow(C.BUSINESS_LEVEL_COST_GROWTH, Math.max(0, level)));
}

export function businessMaxLevel(act: number): number {
  return C.BUSINESS_MAX_LEVEL[Math.min(C.BUSINESS_MAX_LEVEL.length, Math.max(1, act)) - 1]!;
}

/** Recette horaire de toutes les entreprises du joueur. */
export function totalRate(b: Pick<PlayerBusinesses, 'owned'>): number {
  let r = 0;
  for (const [id, x] of Object.entries(b.owned)) r += businessRate(findBusiness(id)!, x.level);
  return Math.round(r * 100) / 100;
}

/** Plafond du coffre (avant taxe). */
export function vaultCap(b: Pick<PlayerBusinesses, 'owned' | 'vault_level'>): number {
  return money(totalRate(b) * vaultDef(b.vault_level).hours);
}

/** Contenu du coffre maintenant (avant taxe), plafonné. */
export function vaultAmount(b: PlayerBusinesses, now: Date): number {
  const cap = vaultCap(b);
  if (!b.vault_at) return b.vault_eur;
  const hours = Math.max(0, (now.getTime() - new Date(b.vault_at).getTime()) / HOUR_MS);
  return money(Math.min(Math.max(cap, b.vault_eur), b.vault_eur + totalRate(b) * hours));
}

/** Heure à laquelle le coffre sera plein (null : pas de recette). */
export function vaultFullAt(b: PlayerBusinesses, now: Date): Date | null {
  const rate = totalRate(b);
  if (rate <= 0) return null;
  const left = vaultCap(b) - vaultAmount(b, now);
  return new Date(now.getTime() + Math.max(0, left / rate) * HOUR_MS);
}

/** Arrête le compte du coffre maintenant (avant tout changement de recette). */
function settle(b: PlayerBusinesses, now: Date): void {
  b.vault_eur = vaultAmount(b, now);
  b.vault_at = now.toISOString();
}

// ---------------------------------------------------------------------------
// Règles (lèvent Error ; les actions les traduisent en refus)
// ---------------------------------------------------------------------------
function wealthOf(s: ActView, playerId: string): number | null {
  const p = s.players.find((x) => x.id === playerId);
  return p ? p.private_wealth_eur : null;
}

export function openBusinessBlocker(s: ActView, playerId: string, id: unknown): string | null {
  const def = findBusiness(id);
  if (!def) return 'Choisissez une entreprise.';
  if (businessesOf(s.village, playerId).owned[def.id]) return `${def.label} : vous l’avez déjà.`;
  if (actOf(s) < def.act) return `${def.label} : à partir de l’Acte ${def.act}.`;
  const w = wealthOf(s, playerId);
  if (w !== null && w < def.cost_eur) return `Il faut ${def.cost_eur} € d’épargne.`;
  return null;
}

export function openBusiness(s: GameSnapshot, fx: EngineEffects, player: Player, id: unknown, now: Date): C.BusinessDef {
  const blocker = openBusinessBlocker(s, player.id, id);
  if (blocker) throw new Error(blocker);
  const def = findBusiness(id)!;
  const b = ensureBusinesses(s.village, player.id);
  settle(b, now);
  player.private_wealth_eur = money(player.private_wealth_eur - def.cost_eur);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -def.cost_eur, label: `Mon entreprise : ${def.label}`, category: 'business', created_by: player.id });
  b.owned[def.id] = { level: 1, since: dayKey(now) };
  pushEvent(fx, s, {
    event_type: 'business_opened',
    title: `${player.display_name} ouvre : ${def.icon} ${def.label}`,
    body: `${def.summary}${def.model ? ` Une idée venue de ${def.model}.` : ''} ${businessTaxPct(s.village)} % de chaque recette iront à la caisse commune.`,
    data: { player_id: player.id, business: def.id },
  });
  return def;
}

export function upgradeBusinessBlocker(s: ActView, playerId: string, id: unknown): string | null {
  const def = findBusiness(id);
  if (!def) return 'Choisissez une entreprise.';
  const cur = businessesOf(s.village, playerId).owned[def.id];
  if (!cur) return `${def.label} : ouvrez-la d’abord.`;
  const max = businessMaxLevel(actOf(s));
  if (cur.level >= max) return max < C.BUSINESS_MAX_LEVEL[C.BUSINESS_MAX_LEVEL.length - 1]! ? `${def.label} : niveau ${max} au plus pendant cet Acte.` : `${def.label} : niveau maximal.`;
  const cost = businessLevelCost(def, cur.level);
  const w = wealthOf(s, playerId);
  if (w !== null && w < cost) return `Il faut ${cost} € d’épargne.`;
  return null;
}

export function upgradeBusiness(s: GameSnapshot, fx: EngineEffects, player: Player, id: unknown, now: Date): { def: C.BusinessDef; level: number; cost: number; milestone: boolean } {
  const blocker = upgradeBusinessBlocker(s, player.id, id);
  if (blocker) throw new Error(blocker);
  const def = findBusiness(id)!;
  const b = ensureBusinesses(s.village, player.id);
  const cur = b.owned[def.id]!;
  const cost = businessLevelCost(def, cur.level);
  settle(b, now);
  player.private_wealth_eur = money(player.private_wealth_eur - cost);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -cost, label: `${def.label} : niveau ${cur.level + 1}`, category: 'business', created_by: player.id });
  cur.level += 1;
  const milestone = C.BUSINESS_MILESTONES.includes(cur.level);
  if (milestone) {
    pushEvent(fx, s, {
      event_type: 'business_milestone',
      title: `${def.icon} ${def.label} de ${player.display_name} : niveau ${cur.level}, recettes ×${C.BUSINESS_MILESTONE_FACTOR} !`,
      body: `Palier atteint : ${businessRate(def, cur.level).toFixed(2)} € par heure.`,
      data: { player_id: player.id, business: def.id, level: cur.level },
    });
  }
  return { def, level: cur.level, cost, milestone };
}

/** Sans entreprise ni reste dans le coffre (règle sans l'heure, pour le precheck). */
export function ownerBlocker(v: BizVillage, playerId: string): string | null {
  const b = businessesOf(v, playerId);
  return Object.keys(b.owned).length === 0 && b.vault_eur <= 0 ? 'Ouvrez d’abord une entreprise.' : null;
}

export function collectBlocker(v: BizVillage, playerId: string, now: Date): string | null {
  const b = businessesOf(v, playerId);
  const owner = ownerBlocker(v, playerId);
  if (owner) return owner;
  if (vaultAmount(b, now) < 0.01) return 'Le coffre est vide : revenez plus tard.';
  return null;
}

/** Relève le coffre : argent privé, taxe communale à la caisse. */
export function collectVault(s: GameSnapshot, fx: EngineEffects, player: Player, now: Date): { gross: number; tax: number; net: number; full: boolean } {
  const blocker = collectBlocker(s.village, player.id, now);
  if (blocker) throw new Error(blocker);
  const b = ensureBusinesses(s.village, player.id);
  const gross = vaultAmount(b, now);
  const full = gross >= vaultCap(b) - 0.01;
  const tax = money((gross * businessTaxPct(s.village)) / 100);
  const net = money(gross - tax);
  b.vault_eur = 0;
  b.vault_at = now.toISOString();
  b.collected_total_eur = money(b.collected_total_eur + net);
  player.private_wealth_eur = money(player.private_wealth_eur + net);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: net, label: 'Recettes de mes entreprises', category: 'business', created_by: player.id });
  if (tax > 0) {
    s.village.treasury_eur = money(s.village.treasury_eur + tax);
    pushLedger(fx, s, { account: 'treasury', amount_eur: tax, label: `Taxe communale sur les entreprises de ${player.display_name}`, category: 'business', created_by: player.id });
  }
  return { gross, tax, net, full };
}

export function vaultUpgradeBlocker(s: ActView, playerId: string): string | null {
  const b = businessesOf(s.village, playerId);
  const next = C.VAULT_LEVELS.find((l) => l.level === b.vault_level + 1);
  if (!next) return 'Votre coffre est au niveau maximal.';
  if (Object.keys(b.owned).length === 0) return 'Ouvrez d’abord une entreprise.';
  const w = wealthOf(s, playerId);
  if (w !== null && w < next.cost_eur) return `Il faut ${next.cost_eur} € d’épargne.`;
  return null;
}

export function upgradeVault(s: GameSnapshot, fx: EngineEffects, player: Player, now: Date): (typeof C.VAULT_LEVELS)[number] {
  const blocker = vaultUpgradeBlocker(s, player.id);
  if (blocker) throw new Error(blocker);
  const b = ensureBusinesses(s.village, player.id);
  const next = vaultDef(b.vault_level + 1);
  settle(b, now);
  player.private_wealth_eur = money(player.private_wealth_eur - next.cost_eur);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -next.cost_eur, label: `Mon coffre : ${next.name.toLowerCase()} (${next.hours} h)`, category: 'business', created_by: player.id });
  b.vault_level = next.level;
  return next;
}

// ---------------------------------------------------------------------------
// Intendant
// ---------------------------------------------------------------------------
export function hireStewardBlocker(s: ActView, playerId: string): string | null {
  const b = businessesOf(s.village, playerId);
  if (b.steward) return 'Vous avez déjà un intendant.';
  const w = wealthOf(s, playerId);
  if (w !== null && w < C.STEWARD_HIRE_EUR) return `Il faut ${C.STEWARD_HIRE_EUR} € d’épargne.`;
  return null;
}

export function hireSteward(s: GameSnapshot, fx: EngineEffects, player: Player, reinvest: boolean, now: Date): void {
  const blocker = hireStewardBlocker(s, player.id);
  if (blocker) throw new Error(blocker);
  const b = ensureBusinesses(s.village, player.id);
  player.private_wealth_eur = money(player.private_wealth_eur - C.STEWARD_HIRE_EUR);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -C.STEWARD_HIRE_EUR, label: 'Embauche de mon intendant', category: 'business', created_by: player.id });
  b.steward = { since: dayKey(now), reinvest };
  stewardSow(s, fx, player, now); // il sème tout de suite les parcelles libres
}

export function stewardBlocker(v: BizVillage, playerId: string): string | null {
  return businessesOf(v, playerId).steward ? null : 'Vous n’avez pas d’intendant.';
}

export function dismissSteward(s: GameSnapshot, player: Player): void {
  const blocker = stewardBlocker(s.village, player.id);
  if (blocker) throw new Error(blocker);
  ensureBusinesses(s.village, player.id).steward = null;
}

export function setStewardReinvest(s: GameSnapshot, player: Player, on: boolean): void {
  const blocker = stewardBlocker(s.village, player.id);
  if (blocker) throw new Error(blocker);
  const b = ensureBusinesses(s.village, player.id);
  b.steward = { ...b.steward!, reinvest: on };
}

/** Amélioration la moins chère qu'un intendant peut payer en gardant la réserve (pur). */
export function cheapestUpgrade(s: ActView, playerId: string): { kind: 'business'; def: C.BusinessDef; cost: number } | { kind: 'vault'; cost: number } | null {
  const b = businessesOf(s.village, playerId);
  const w = wealthOf(s, playerId) ?? 0;
  const options: ({ kind: 'business'; def: C.BusinessDef; cost: number } | { kind: 'vault'; cost: number })[] = [];
  for (const [id, x] of Object.entries(b.owned)) {
    const def = findBusiness(id)!;
    if (x.level < businessMaxLevel(actOf(s))) options.push({ kind: 'business', def, cost: businessLevelCost(def, x.level) });
  }
  // Un coffre trop petit pour une nuit complète fait perdre des recettes : l'intendant le grandit aussi
  const nextVault = C.VAULT_LEVELS.find((l) => l.level === b.vault_level + 1);
  if (nextVault && vaultDef(b.vault_level).hours < 24 && options.length > 0) options.push({ kind: 'vault', cost: nextVault.cost_eur });
  const ok = options.filter((o) => w - o.cost >= C.STEWARD_RESERVE_EUR).sort((a, b2) => a.cost - b2.cost);
  return ok[0] ?? null;
}

/** Sème les parcelles libres : dernière culture de l'intendant, sinon la plus rentable que l'épargne et l'Acte permettent. */
export function stewardSow(s: GameSnapshot, fx: EngineEffects, p: Player, now: Date): number {
  const b = ensureBusinesses(s.village, p.id);
  if (!b.steward) return 0;
  const free = () => domainOf(s.village, p.id).crops.filter((c) => c === null).length;
  let sown = 0;
  const ranked = [...C.DOMAIN_CROPS].sort((x, y) => y.yield * y.unit_eur / y.hours - x.yield * x.unit_eur / x.hours);
  const order = [b.steward.crop, ...ranked.map((c) => c.id)].filter((id): id is string => !!id && !!findCrop(id));
  for (const id of order) {
    while (free() > 0) {
      const before = free();
      try {
        plantCrops(s, fx, p, id, now);
      } catch {
        // pas assez pour toutes les parcelles : une par une
        const idx = domainOf(s.village, p.id).crops.findIndex((c) => c === null);
        try {
          plantCrops(s, fx, p, id, now, idx);
        } catch {
          break;
        }
      }
      const after = free();
      if (after >= before) break;
      sown += before - after;
      b.steward.crop = id;
    }
    if (free() === 0) break;
    if (sown > 0) break; // il a semé ce qu'il pouvait de cette culture
  }
  return sown;
}

/** Chaque nuit (closeDay, après les domaines) : les intendants font leur tournée à minuit. */
export function processStewards(s: GameSnapshot, fx: EngineEffects, endedKey: string, midnight: Date): void {
  const v = s.village;
  const all = lifeOf(v).businesses;
  if (!all) return;
  const nights: Record<string, StewardNight> = {};
  for (const p of activePlayers(s)) {
    if (!all[p.id]?.steward) continue;
    const night: StewardNight = { day: endedKey, collected: 0, harvested: 0, units: 0, replanted: 0, sold: 0, upgraded: null };
    // 1. Le coffre
    if (!collectBlocker(v, p.id, midnight)) night.collected = collectVault(s, fx, p, midnight).net;
    // 2. Le champ : ramasser, puis ressemer la même culture sur chaque parcelle
    const d = domainOf(v, p.id);
    const plan = planHarvest(d, midnight);
    if (plan.indexes.length > 0) {
      const again = plan.indexes.map((i) => ({ i, crop: d.crops[i]!.crop }));
      const h = harvestField(s, p, midnight);
      night.harvested = h.plots;
      night.lost = h.lost;
      night.units = Object.values(h.gathered).reduce((a, n) => a + n, 0);
      for (const { i, crop } of again) {
        if (!findCrop(crop)) continue;
        try {
          plantCrops(s, fx, p, crop, midnight, i);
          night.replanted += 1;
          ensureBusinesses(v, p.id).steward!.crop = crop;
        } catch {
          break; // plus d'argent pour les graines ou culture plus permise : on s'arrête là
        }
      }
    }
    // 2 bis. Parcelles encore libres (jamais semées, ou ramassées à la main) : il les sème aussi
    night.replanted += stewardSow(s, fx, p, midnight);
    // 3. Le grenier : vendu si le cours du jour est bon ou s'il déborde bientôt
    const after = domainOf(v, p.id);
    const used = granaryUsed(after);
    const factor = produceDayFactor(endedKey);
    if (used > 0 && (factor >= 1 || (used * 100) / granaryCapacity(after.house_level) >= C.STEWARD_SELL_FULL_PCT)) {
      night.sold = sellProduce(s, fx, p, 'all', factor).net;
    }
    // 4. Réinvestir (si demandé) : une amélioration par nuit, la moins chère
    if (all[p.id]!.steward!.reinvest) {
      const up = cheapestUpgrade(s, p.id);
      if (up?.kind === 'business') {
        const r = upgradeBusiness(s, fx, p, up.def.id, midnight);
        night.upgraded = `${r.def.icon} ${r.def.label} niveau ${r.level}`;
      } else if (up?.kind === 'vault') {
        const r = upgradeVault(s, fx, p, midnight);
        night.upgraded = `coffre : ${r.name.toLowerCase()} (${r.hours} h)`;
      }
    }
    nights[p.id] = night;
  }
  if (Object.keys(nights).length > 0 || lifeOf(v).stewards_last) ensureLife(v).stewards_last = Object.keys(nights).length > 0 ? nights : null;
}

/** Chaque lundi (closeSeason) : salaire des intendants ; faute d'épargne, l'intendant s'en va. */
export function closeBusinessWeek(s: GameSnapshot, fx: EngineEffects): void {
  const all = lifeOf(s.village).businesses;
  if (!all) return;
  for (const p of s.players) {
    if (!all[p.id]?.steward) continue;
    const b = ensureBusinesses(s.village, p.id);
    if (p.is_active_slot && p.private_wealth_eur >= C.STEWARD_WEEKLY_EUR) {
      p.private_wealth_eur = money(p.private_wealth_eur - C.STEWARD_WEEKLY_EUR);
      pushLedger(fx, s, { account: 'private', player_id: p.id, amount_eur: -C.STEWARD_WEEKLY_EUR, label: 'Salaire de mon intendant', category: 'business', created_by: p.id });
    } else {
      b.steward = null;
      pushEvent(fx, s, {
        event_type: 'steward_left',
        title: `L’intendant de ${p.display_name} s’en va`,
        body: `Faute de ${C.STEWARD_WEEKLY_EUR} € pour son salaire, il rend les clés : le coffre et le champ attendront.`,
        data: { player_id: p.id },
      });
    }
  }
}

/** « Tout vendre » au marché : rations que le hameau garde (14 jours de consommation, au moins 20). */
export function marketKeepRations(s: GameSnapshot): number {
  return Math.max(C.MARKET_SELL_ALL_KEEP.rations, Math.ceil(dailyFoodConsumption(s) * C.MARKET_SELL_ALL_FOOD_DAYS));
}

/** Les plus grosses fortunes d'entreprise (recette horaire), avec le nombre d'entreprises (pur). */
export function businessRanking(s: ActView): { player_id: string; rate: number; count: number; best: string | null }[] {
  return s.players
    .filter((p) => p.is_active_slot)
    .map((p) => {
      const b = businessesOf(s.village, p.id);
      const best = Object.entries(b.owned).sort((x, y) => businessRate(findBusiness(y[0])!, y[1].level) - businessRate(findBusiness(x[0])!, x[1].level))[0];
      return { player_id: p.id, rate: totalRate(b), count: Object.keys(b.owned).length, best: best ? best[0] : null };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.rate - a.rate);
}
