// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/trades.ts
/**
 * Métiers des immigrés (V8.1) [GDD §4.2 bis] : en plus des huit spécialités du chantier, un candidat
 * peut être boulanger·ère, pêcheur·se, infirmier·ère, instituteur·trice, musicien·ne, apiculteur·trice ou
 * fromager·ère. Le métier et le sexe sont mémorisés dans `village_migrants.traits` (aucune migration) ;
 * la spécialité de base reste l'une des huit de la base. Chaque nuit, un résident en état de travailler
 * apporte son atout au hameau, proportionnel à son niveau (1 à 5) : `processTrades` (closeDay).
 */
import * as C from './constants.ts';
import { ensureLife } from './life.ts';
import { clamp, round2 } from './math.ts';
import { activePlayers, residents } from './population.ts';
import type { Rng } from './rng.ts';
import { addPantry } from './supply.ts';
import type { GameSnapshot, Migrant, ResidentTraits } from './types.ts';

export type Sex = 'f' | 'm';

const FEMALE_FIRST = [
  'Montse', 'Núria', 'Nuria', 'Carmen', 'Rocío', 'Rocio', 'Fatima', 'Salma', 'Aminata', 'Awa', 'Ioana', 'Elena', 'Olena', 'Iryna',
  'Luisa', 'Paola', 'Sofía', 'Sofia', 'Valentina', 'Maria', 'María', 'Liza', 'Chloé', 'Léa', 'Sanne', 'Anouk', 'Marta', 'Laia', 'Júlia',
  'Julia', 'Ana', 'Lucía', 'Lucia', 'Inés', 'Ines', 'Amina', 'Khadija', 'Leila', 'Nadia', 'Yasmina', 'Fanta', 'Mariama', 'Binta',
  'Oksana', 'Natalia', 'Natalya', 'Tetiana', 'Daniela', 'Camila', 'Isabela', 'Marisol', 'Imelda', 'Joy', 'Camille', 'Manon', 'Emma',
  'Sarah', 'Claire', 'Marie', 'Sophie', 'Lena', 'Eva', 'Mila', 'Ilse', 'Femke', 'Alba', 'Pilar', 'Dolors', 'Mercè', 'Neus',
];

/** Sexe déduit du prénom (liste des prénoms féminins connus) ; les prénoms inconnus sont tenus pour masculins. */
export function sexFromName(fullName: string): Sex {
  const first = fullName.trim().split(/\s+/)[0] ?? '';
  return FEMALE_FIRST.some((f) => f.toLowerCase() === first.toLowerCase()) ? 'f' : 'm';
}

export function tradeDef(code: unknown): C.TradeDef | undefined {
  return C.TRADES.find((t) => t.code === code);
}

export function normalizeTrade(raw: unknown): C.TradeCode | undefined {
  return tradeDef(String(raw ?? '').trim().toLowerCase())?.code;
}

export function pickTrade(rng: Rng): C.TradeCode {
  return rng.weighted(C.TRADES.map((t) => [t.code, t.weight] as const));
}

export function tradeOfMigrant(m: Pick<Migrant, 'traits'>): C.TradeDef | undefined {
  const t: ResidentTraits = m.traits && typeof m.traits === 'object' ? m.traits : {};
  return tradeDef(t.trade);
}

export interface JobLabel {
  icon: string;
  label: string;
  /** Atout de la nuit, ou null pour un métier du chantier. */
  perk: string | null;
}

/** Métier affiché d'un résident : son métier s'il en a un, sinon sa spécialité de chantier. */
export function jobLabel(m: Pick<Migrant, 'traits' | 'full_name'>, specialtyLabel: string): JobLabel {
  const trade = tradeOfMigrant(m);
  if (!trade) return { icon: '🛠️', label: specialtyLabel, perk: null };
  const sex = (m.traits?.sex as Sex | undefined) ?? sexFromName(m.full_name);
  return { icon: trade.icon, label: sex === 'f' ? trade.label_f : trade.label_m, perk: trade.perk };
}

export interface TradeLine {
  id: string;
  trade: C.TradeCode;
  gain: C.TradeGain;
  amount: number;
}

/** Atouts de la nuit (calcul pur) : un résident en état de travailler (santé, pas au cachot). */
export function planTrades(s: GameSnapshot, now: Date): TradeLine[] {
  const out: TradeLine[] = [];
  for (const m of residents(s)) {
    const def = tradeOfMigrant(m);
    if (!def || m.health_pct < C.TRADE_MIN_HEALTH) continue;
    if (m.is_detained_until && new Date(m.is_detained_until) > now) continue;
    const level = clamp(Math.round(m.specialty_level), 1, 5);
    out.push({ id: m.id, trade: def.code, gain: def.gain, amount: round2(def.per_level * level) });
  }
  return out;
}

/** Applique les atouts de la nuit ; le bilan est gardé dans `life.trades_last`. */
export function processTrades(s: GameSnapshot, day: string, now: Date): TradeLine[] {
  const v = s.village;
  const lines = planTrades(s, now);
  const life = ensureLife(v);
  if (lines.length === 0) {
    if (life.trades_last) life.trades_last = null;
    return lines;
  }
  let health = 0;
  const gauge = (x: number) => clamp(round2(x), 0, 100);
  for (const l of lines) {
    if (l.gain === 'rations') v.food_rations = round2(v.food_rations + l.amount);
    else if (l.gain === 'morale') v.morale_pct = gauge(v.morale_pct + l.amount);
    else if (l.gain === 'honey') addPantry(v, 'honey_kg', l.amount);
    else if (l.gain === 'cheese') addPantry(v, 'cheese_kg', l.amount);
    else health += l.amount;
  }
  if (health > 0) {
    for (const p of activePlayers(s)) p.health_pct = Math.round(clamp(p.health_pct + health, 0, 100));
    for (const m of residents(s)) m.health_pct = Math.round(clamp(m.health_pct + health, 0, 100));
  }
  life.trades_last = { day, lines: lines.map((l) => ({ ...l })) };
  return lines;
}

/** Texte « ce que ce résident apporte chaque nuit » (interface). */
export function tradeGainText(def: C.TradeDef, level: number): string {
  const n = round2(def.per_level * clamp(Math.round(level), 1, 5));
  const what: Record<C.TradeGain, string> = {
    rations: `+${n} ration${n > 1 ? 's' : ''}`,
    health: `+${n} % de santé pour chacun`,
    morale: `+${n} % de moral`,
    honey: `+${n} kg de miel`,
    cheese: `+${n} kg de fromage`,
  };
  return what[def.gain];
}
