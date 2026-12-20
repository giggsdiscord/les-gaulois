/**
 * Mon domaine vu par l'interface (V6.5) : parcelles et minuteurs, grenier, champ, maison, loyers,
 * sélecteurs du formulaire d'action et entrées du fil « Aujourd'hui ».
 * Relit les règles du moteur (`domain.ts`) : si une règle change, ce fichier suit sans copie.
 * Pur (aucun DOM) : testé dans tests/app/domain.test.ts.
 */
import {
  constants as C,
  cropState,
  cropYield,
  dayKey,
  domainOf,
  domainRanking,
  expandBlocker,
  expandCost,
  fieldLevelDef,
  fieldYieldFactor,
  granaryCapacity,
  granaryUsed,
  growHours,
  growthWeather,
  houseBlocker,
  houseDef,
  maxPlots,
  plantBlocker,
  planHarvest,
  plantPlanBlocker,
  prestigeOf,
  produceDayFactor,
  quoteProduceGift,
  quoteProduceSale,
  rentForNight,
  sovereignAct,
  upgradeFieldBlocker,
  upgradeFieldCost,
  type CropState,
  type GameSnapshot,
  type GrowthWeather,
  type PlayerDomain,
} from '../engine.ts';
import type { GameData } from '../api/types.ts';
import { countdown, timeShort } from './format.ts';

export type DomainData = Pick<GameData, 'village' | 'players' | 'me'>;

/** État minimal attendu par les règles du moteur (seuls village et joueurs servent). */
function view(data: DomainData): Pick<GameSnapshot, 'village' | 'players'> {
  const players = data.players.map((p) => (p.id === data.me.id ? { ...p, private_wealth_eur: data.me.private_wealth_eur } : { ...p, private_wealth_eur: Number.MAX_SAFE_INTEGER }));
  return { village: data.village, players } as unknown as Pick<GameSnapshot, 'village' | 'players'>;
}

export interface PlotView {
  index: number;
  crop: C.DomainCropDef | null;
  state: CropState | null;
  /** « Prêt dans 01:12:09 », « Mûr — à ramasser avant 18:00 »… */
  label: string;
  tone: 'empty' | 'growing' | 'ready' | 'spoiling' | 'lost';
}

export interface CropChoice {
  def: C.DomainCropDef;
  hours: number;
  /** Récolte d'une parcelle au niveau actuel. */
  units: number;
  /** Valeur d'une parcelle à la vente (avant taxe). */
  value: number;
  blocked: string | null;
}

export interface DomainView {
  domain: PlayerDomain;
  plots: PlotView[];
  free: number;
  growing: number;
  /** Parcelles à ramasser (mûres ou abîmées). */
  ready: number;
  spoiling: number;
  lost: number;
  /** Prochaine récolte mûre (parcelles en pousse). */
  nextReadyAt: Date | null;
  harvest: ReturnType<typeof planHarvest>;
  granary: { def: C.DomainCropDef; units: number; value: number }[];
  granaryUsed: number;
  granaryCap: number;
  sale: ReturnType<typeof quoteProduceSale>;
  /** Cours du jour des récoltes (V6.6) : × prix fixe. */
  saleFactor: number;
  gift: ReturnType<typeof quoteProduceGift>;
  field: { level: number; name: string; factor: number; next: { level: number; name: string; cost: number; blocked: string | null } | null };
  expand: { cost: number; max: number; blocked: string | null };
  house: { def: C.HouseLevelDef | null; next: (C.HouseLevelDef & { blocked: string | null }) | null };
  rentTonight: ReturnType<typeof rentForNight>;
  prestige: number;
  weather: GrowthWeather;
  crops: CropChoice[];
}

function plotView(index: number, pc: PlayerDomain['crops'][number], now: Date): PlotView {
  if (!pc) return { index, crop: null, state: null, label: 'Libre : à semer', tone: 'empty' };
  const crop = C.DOMAIN_CROPS.find((c) => c.id === pc.crop) ?? null;
  const st = cropState(pc, now);
  if (!crop || !st) return { index, crop: null, state: null, label: 'Libre : à semer', tone: 'empty' };
  if (st.status === 'growing') return { index, crop, state: st, label: `Prêt dans ${countdown(st.readyAt.toISOString(), now)}`, tone: 'growing' };
  if (st.status === 'ready') return { index, crop, state: st, label: `À ramasser avant ${timeShort(st.spoilAt.toISOString())}`, tone: 'ready' };
  if (st.status === 'spoiling') return { index, crop, state: st, label: 'S’abîme : ramassez vite (moitié perdue)', tone: 'spoiling' };
  return { index, crop, state: st, label: 'Perdu : récolte fanée', tone: 'lost' };
}

export function domainView(data: DomainData, playerId: string, now: Date): DomainView {
  const s = view(data);
  const v = data.village;
  const d = domainOf(v, playerId);
  const plots = d.crops.map((pc, i) => plotView(i, pc, now));
  const growingAt = plots.filter((p) => p.tone === 'growing').map((p) => p.state!.readyAt.getTime());
  const nextField = fieldLevelDef(d.field_level + 1);
  const nextHouse = houseDef(d.house_level + 1);
  const mine = playerId === data.me.id;
  return {
    domain: d,
    plots,
    free: plots.filter((p) => p.tone === 'empty').length,
    growing: growingAt.length,
    ready: plots.filter((p) => p.tone === 'ready' || p.tone === 'spoiling').length,
    spoiling: plots.filter((p) => p.tone === 'spoiling').length,
    lost: plots.filter((p) => p.tone === 'lost').length,
    nextReadyAt: growingAt.length ? new Date(Math.min(...growingAt)) : null,
    harvest: planHarvest(d, now),
    granary: C.DOMAIN_CROPS.filter((c) => (d.granary[c.id] ?? 0) > 0).map((c) => ({ def: c, units: d.granary[c.id]!, value: Math.round(c.unit_eur * d.granary[c.id]! * 100) / 100 })),
    granaryUsed: granaryUsed(d),
    granaryCap: granaryCapacity(d.house_level),
    sale: quoteProduceSale(d, undefined, produceDayFactor(dayKey(now))),
    saleFactor: produceDayFactor(dayKey(now)),
    gift: quoteProduceGift(d),
    field: {
      level: d.field_level,
      name: fieldLevelDef(d.field_level)?.name ?? '',
      factor: Math.round(fieldYieldFactor(d.field_level) * 100) / 100,
      next: nextField ? { level: nextField.level, name: nextField.name, cost: upgradeFieldCost(d.field_level), blocked: mine ? upgradeFieldBlocker(s, playerId) : null } : null,
    },
    expand: { cost: expandCost(d.plots), max: maxPlots(sovereignAct(v)), blocked: mine ? expandBlocker(s, playerId) : null },
    house: { def: houseDef(d.house_level) ?? null, next: nextHouse ? { ...nextHouse, blocked: mine ? houseBlocker(s, playerId) : null } : null },
    rentTonight: rentForNight(d.house_level, v, dayKey(now)),
    prestige: prestigeOf(d),
    weather: growthWeather(v, d.field_level),
    crops: C.DOMAIN_CROPS.map((c) => ({
      def: c,
      hours: growHours(c, v, d.field_level),
      units: cropYield(c, d.field_level),
      value: Math.round(cropYield(c, d.field_level) * c.unit_eur * 100) / 100,
      blocked: (v.act_number ?? 1) < c.minAct ? `À partir de l’Acte ${c.minAct}` : null,
    })),
  };
}

/** Affectation du semis : numéro de parcelle → culture (V8.7). */
export type SowAssignment = Record<number, string>;

/** Texte du paramètre « plan » de l'action : « 0:radis,2:tomates ». */
export function sowPlanText(a: SowAssignment): string {
  return Object.entries(a)
    .map(([plot, crop]) => [Number(plot), crop] as const)
    .sort((x, y) => x[0] - y[0])
    .map(([plot, crop]) => `${plot}:${crop}`)
    .join(',');
}

export interface SowQuote {
  count: number;
  cost: number;
  byCrop: { def: C.DomainCropDef; plots: number }[];
  /** Pourquoi le semis est impossible (aucune parcelle, épargne trop juste, culture pas encore permise…). */
  blocked: string | null;
}

/** Ce que coûterait ce semis (pur) : graines par culture, et le refus éventuel du moteur. */
export function sowQuote(data: DomainData, a: SowAssignment): SowQuote {
  const orders = Object.entries(a).map(([plot, crop]) => ({ plot: Number(plot), crop }));
  const byCrop = C.DOMAIN_CROPS.map((def) => ({ def, plots: orders.filter((o) => o.crop === def.id).length })).filter((x) => x.plots > 0);
  const cost = Math.round(byCrop.reduce((n, x) => n + x.def.seed_eur * x.plots, 0) * 100) / 100;
  let blocked = plantPlanBlocker(view(data), data.me.id, orders);
  if (!blocked && data.me.private_wealth_eur < cost) blocked = `Graines : ${cost} € ; votre épargne n’a que ${data.me.private_wealth_eur.toFixed(2).replace('.', ',')} €.`;
  return { count: orders.length, cost, byCrop, blocked };
}

/** Durée lisible : « 45 min », « 3 h », « 1 j 12 h ». */
export function hoursText(h: number): string {
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 24) return `${Math.round(h * 10) / 10} h`.replace('.', ',');
  const d = Math.floor(h / 24);
  const rest = Math.round(h - d * 24);
  return rest ? `${d} j ${rest} h` : `${d} j`;
}

/** Sélecteurs du formulaire d'action (même forme que `incomeChoices`). */
export function domainChoices(code: string, data: DomainData): { param: string; label: string; options: { id: string; label: string; hint: string; blocked: string | null }[] } | null {
  if (code === 'plant_crop') {
    const s = view(data);
    const dv = domainView(data, data.me.id, new Date(0));
    return {
      param: 'crop',
      label: 'Culture',
      options: dv.crops.map((c) => ({
        id: c.def.id,
        label: `${c.def.icon} ${c.def.label} — ${hoursText(c.hours)}`,
        hint: `${c.units} ${c.def.unit} par parcelle (≈ ${c.value.toFixed(2).replace('.', ',')} €) ; graines ${c.def.seed_eur ? `${c.def.seed_eur} €` : 'gratuites'}.`,
        blocked: plantBlocker(s, data.me.id, c.def.id),
      })),
    };
  }
  if (code === 'sell_produce' || code === 'give_produce') {
    const d = domainOf(data.village, data.me.id);
    const lines = C.DOMAIN_CROPS.filter((c) => (d.granary[c.id] ?? 0) > 0);
    const all = code === 'sell_produce' ? quoteProduceSale(d) : quoteProduceGift(d);
    const allHint = code === 'sell_produce' ? `${(all as ReturnType<typeof quoteProduceSale>).net.toFixed(2).replace('.', ',')} € après taxe.` : giftText(all as ReturnType<typeof quoteProduceGift>);
    return {
      param: 'crop',
      label: 'Récolte',
      options: [
        { id: 'all', label: `🧺 Tout le grenier (${granaryUsed(d)} unités)`, hint: allHint, blocked: granaryUsed(d) > 0 ? null : 'Grenier vide.' },
        ...lines.map((c) => ({ id: c.id, label: `${c.icon} ${c.label} (${d.granary[c.id]} ${c.unit})`, hint: code === 'sell_produce' ? `${quoteProduceSale(d, c.id).net.toFixed(2).replace('.', ',')} € après taxe.` : giftText(quoteProduceGift(d, c.id)), blocked: null })),
      ],
    };
  }
  return null;
}

export function giftText(g: ReturnType<typeof quoteProduceGift>): string {
  const parts = [g.rations ? `${g.rations} rations` : '', g.tomatoes ? `${g.tomatoes} kg de tomates` : ''].filter(Boolean);
  return parts.length ? `Le hameau reçoit ${parts.join(' et ')}.` : 'Un petit panier pour le hameau.';
}

/** Meilleure culture à semer maintenant (la plus rentable par heure parmi celles permises). */
export function bestCrop(dv: DomainView): CropChoice | null {
  const ok = dv.crops.filter((c) => !c.blocked);
  if (ok.length === 0) return null;
  return [...ok].sort((a, b) => (b.value - b.def.seed_eur) / b.hours - (a.value - a.def.seed_eur) / a.hours)[0]!;
}

/** Entrée du fil « Aujourd'hui » : ramasser d'abord (urgent si ça s'abîme), sinon semer les parcelles libres. */
export interface DomainTodo {
  key: 'domain:harvest' | 'domain:plant';
  emoji: string;
  title: string;
  detail: string;
  urgent: boolean;
  actionCode: 'harvest_field' | 'plant_crop';
  params?: Record<string, string>;
}

export function domainTodo(dv: DomainView): DomainTodo | null {
  if (dv.ready > 0 || dv.lost > 0) {
    const got = Object.entries(dv.harvest.gathered).map(([k, n]) => `${C.DOMAIN_CROPS.find((c) => c.id === k)?.icon ?? ''} ${n}`).join(' · ');
    return {
      key: 'domain:harvest',
      emoji: '🧺',
      title: dv.spoiling > 0 ? 'Votre récolte s’abîme : ramassez !' : 'Votre récolte est mûre',
      detail: got ? `Au grenier : ${got}.` : dv.lost > 0 ? 'Des parcelles fanées à nettoyer.' : 'Grenier plein : vendez d’abord.',
      urgent: dv.spoiling > 0,
      actionCode: 'harvest_field',
    };
  }
  if (dv.free > 0) {
    const best = bestCrop(dv);
    if (!best) return null;
    return {
      key: 'domain:plant',
      emoji: best.def.icon,
      title: `Semer dans votre champ : ${best.def.icon} ${best.def.label}`,
      detail: `${dv.free} parcelle${dv.free > 1 ? 's' : ''} libre${dv.free > 1 ? 's' : ''} ; prêt dans ${hoursText(best.hours)}.`,
      urgent: false,
      actionCode: 'plant_crop',
      params: { crop: best.def.id },
    };
  }
  return null;
}

/** Les plus beaux domaines (prestige), avec le prénom. */
export function domainBoard(data: DomainData): { player_id: string; name: string; emoji: string; prestige: number; house: C.HouseLevelDef | null; field_level: number; plots: number }[] {
  return domainRanking(view(data)).map((r) => {
    const p = data.players.find((x) => x.id === r.player_id);
    return { player_id: r.player_id, name: p?.display_name ?? '?', emoji: p?.avatar_emoji ?? '🙂', prestige: r.prestige, house: houseDef(r.house_level) ?? null, field_level: r.field_level, plots: r.plots };
  });
}

/** « de Julio », « d’Alex » : complément du nom avec élision. */
export function ofName(name: string): string {
  return /^[aeiouyhàâäéèêëîïôöûü]/i.test(name) ? `d’${name}` : `de ${name}`;
}

/** Emplacement du domaine d'un joueur sur la carte (par numéro de place). */
export function domainSite(slot: number): (typeof C.DOMAIN_SITES)[number] | undefined {
  return C.DOMAIN_SITES.find((x) => x.slot === slot);
}

/** Domaine dessiné sur la carte du hameau (un par joueur actif). */
export interface MapDomain {
  player_id: string;
  name: string;
  emoji: string;
  color: string;
  site: (typeof C.DOMAIN_SITES)[number];
  house: C.HouseLevelDef | null;
  plots: PlotView['tone'][];
  /** Une récolte attend (mûre ou abîmée). */
  ready: boolean;
  spoiling: boolean;
  mine: boolean;
}

export function mapDomains(data: DomainData, now: Date): MapDomain[] {
  const out: MapDomain[] = [];
  for (const p of data.players) {
    if (!p.is_active_slot || p.status === 'banished' || p.status === 'executed') continue;
    const site = domainSite(p.slot_number);
    if (!site) continue;
    const d = domainOf(data.village, p.id);
    const plots = d.crops.map((pc, i) => plotView(i, pc, now).tone);
    out.push({
      player_id: p.id,
      name: p.display_name,
      emoji: p.avatar_emoji,
      color: p.avatar_color,
      site,
      house: houseDef(d.house_level) ?? null,
      plots,
      ready: plots.some((t) => t === 'ready' || t === 'spoiling'),
      spoiling: plots.includes('spoiling'),
      mine: p.id === data.me.id,
    });
  }
  return out;
}
