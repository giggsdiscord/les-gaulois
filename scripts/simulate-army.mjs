#!/usr/bin/env node
/**
 * Équilibrage de l'armée [GDD §5.24] : 60 nuits jouées par le vrai moteur pour un village pauvre,
 * moyen et riche. La caisse vit de ses recettes réelles (coffre relevé, loyers, installations,
 * sociétés, marché, gîte…) ; le village recrute dès que la caisse le permet, et s'entraîne.
 * Recettes = écritures positives de la caisse au grand livre ; solde = écritures de l'armée.
 * Avec --conquest [GDD §5.25] : mêmes villages à l'Acte III, qui enchaînent aussi les campagnes (Alt Urgell,
 * puis l'Andorre, puis le reste de la province) dès que les chances dépassent 55 % avant
 * préparation (25 % après 30 nuits : un village pauvre finit par tenter le coup).
 * Batailles tirées au sort : médiane de 15 tirages.
 * Usage : node scripts/simulate-army.mjs [nuits] [--conquest]
 */
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const E = await import(pathToFileURL(join(root, 'src', 'engine', 'index.ts')).href);
const { seedSnapshot } = await import(pathToFileURL(join(root, 'tests', 'fixtures.ts')).href);
const NIGHTS = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a))) || 60;
const CONQUEST = process.argv.includes('--conquest');
const C = E.constants;

/** Trois villages : ce qui est déjà en place, combien de joueurs actifs et ce qu'ils visent. */
const VILLAGES = [
  { name: 'Pauvre', act: 1, treasury: 3000, players: 2, collects: 1, installs: ['roadside_stall'], net: 0, companies: [], roofs: false, gite: false, energy: 1 },
  { name: 'Moyen', act: 2, treasury: 15000, players: 4, collects: 2, installs: ['roadside_stall', 'bread_round', 'livestock_produce'], net: 2, companies: ['enjie_solaire', 'capgemeaux'], roofs: true, gite: true, energy: 3 },
  { name: 'Riche', act: 3, treasury: 80000, players: 7, collects: 2, installs: ['roadside_stall', 'bread_round', 'livestock_produce', 'power_resale', 'gite_booking', 'collector_stamps'], net: 3, companies: ['enjie_solaire', 'capgemeaux', 'perroquet_drones', 'hydrogaule', 'dassaut', 'mistrail'], roofs: true, gite: true, energy: 4 },
];

if (CONQUEST) {
  for (const d of VILLAGES) d.act = 3;
  VILLAGES.splice(2, 0, { ...VILLAGES[1], name: 'Moyen, 7 joueurs', players: 7 });
}

function run(def, draw = 0) {
  let s = seedSnapshot();
  if (draw > 0) s.village.id = `${s.village.id}:${draw}`;
  const v = s.village;
  Object.assign(v, { act_number: def.act, treasury_eur: def.treasury, food_rations: 5000, gite_open: def.gite, energy_tier: def.energy, livestock_count: 10, fuel_stock_l: 2000, wood_stock: 2000 });
  const known = new Set(C.AUTO_INSTALLS.map((i) => i.id));
  v.life = {
    ...(v.life ?? {}),
    installs: Object.fromEntries(def.installs.filter((i) => known.has(i)).map((id) => [id, { since: '2026-11-20', by: s.players[0].id, paused: false }])),
    internet_level: def.net,
    companies: Object.fromEntries(def.companies.map((id) => [id, { since: '2026-11-20', unhappy: 0, tax_paid_eur: 0 }])),
    commons: { roofs_leased: def.roofs },
  };
  const totals = { income: 0, pay: 0, buys: 0, min: Infinity, deserted: 0, unpaid: 0, lastPay: 0, lastIncome: 0, conquest: 0, troopsLost: 0 };
  const conquests = [];
  const book = (ledger, last) => {
    for (const l of ledger) {
      if (l.account !== 'treasury') continue;
      if (l.category === 'conquest') totals.conquest += l.amount_eur;
      if (l.category === 'army') {
        if (l.label.startsWith('Solde')) { totals.pay -= l.amount_eur; if (last) totals.lastPay -= l.amount_eur; } else totals.buys -= l.amount_eur;
      } else if (l.amount_eur > 0) { totals.income += l.amount_eur; if (last) totals.lastIncome += l.amount_eur; }
    }
  };
  const act = (now, actor, action_code, params = {}, quantity, last) => {
    const r = E.performAction(s, { action_code, actor_id: actor, params, quantity }, now);
    if (r.ok) { s = r.snapshot; book(r.ledger, last); }
    return r;
  };
  const start = Date.parse('2026-11-23T08:00:00Z');
  const marks = {};
  for (let d = 0; d < NIGHTS; d++) {
    const last = d >= NIGHTS - 14;
    const now = new Date(start + d * 86_400_000);
    s.village.act_number = def.act; // on compare à Acte constant
    const ids = s.players.filter((p) => p.is_active_slot).slice(0, def.players).map((p) => p.id);
    for (let k = 0; k < def.collects; k++) act(new Date(now.getTime() + k * 12 * 3_600_000 - (k ? 60_000 : 0)), ids[0], 'collect_village_vault', {}, undefined, last);
    if (E.currentContract(s.village)) act(now, ids[1], 'work_public_contract', {}, undefined, last);
    act(now, ids[0], 'market_sell_all', {}, undefined, last);
    // Achat le plus puissant possible en gardant un tiers de la caisse, puis la caserne quand elle est pleine
    const day = E.dayKey(now);
    if (!E.armyOf(s.village).order) {
      const v2 = s.village;
      const full = E.troopCount(E.armyOf(v2).units) >= E.armyOf(v2).barracks.cap;
      if (full && !E.barracksBlocker(v2) && E.nextBarracks(v2).cost_eur < v2.treasury_eur * 0.66) act(now, ids[0], 'upgrade_barracks', {}, undefined, last);
      else {
        for (const u of [...C.ARMY_UNITS].reverse()) {
          const qty = Math.min(10, Math.floor((v2.treasury_eur * 0.25) / u.price_eur));
          if (qty >= 1 && !E.recruitBlocker(v2, u.id, qty)) { act(now, ids[0], 'recruit_troops', { unit: u.id }, qty, last); break; }
        }
      }
    }
    if (E.armyOf(s.village).order) for (const p of s.players.filter((x) => x.is_active_slot)) if (E.armyOf(s.village).order) act(now, p.id, 'vote_army_order', { answer: 'yes' }, undefined, last);
    for (const p of ids.slice(0, 3)) if (!E.drillBlocker(s.village, p, day)) act(now, p, 'train_troops', {}, undefined, last);
    if (CONQUEST) {
      // Ces villages ne cultivent rien : la caisse achète aussi leurs rations et leur gasoil
      const buy = (catalog_item_id) => {
        const g = E.performAction(s, { action_code: 'buy_supplies', actor_id: ids[0], catalog_item_id, quantity: 1 }, now);
        if (g.ok) { s = g.snapshot; book(g.ledger, last); }
        return g.ok;
      };
      if (s.village.fuel_stock_l < 200) buy('andorre_gasoil');
      for (let k = 0; k < 4 && s.village.food_rations < 90; k++) if (!buy('andorre_conserves')) break;
      const pick = () => E.attackableTerritories(s.village)
        .map((t) => ({ t, chance: E.battleOdds(s.village, t).chance, rank: t.id === 'ES-25-04' ? 0 : t.country === 'AD' ? 1 : 2 }))
        .filter((x) => x.chance >= (d < 30 ? 55 : 25) && !E.launchBlocker(s.village, x.t.id, day))
        .sort((a, b) => a.rank - b.rank || b.chance - a.chance)[0];
      const target = E.conquestOf(s.village).campaign ? null : pick();
      if (target) act(now, ids[0], 'launch_campaign', { territory: target.t.id }, undefined, last);
      for (const p of s.players.filter((x) => x.is_active_slot)) if (E.conquestOf(s.village).campaign?.status === 'vote') act(now, p.id, 'vote_campaign', { answer: 'yes' }, undefined, last);
      // La moitié des joueurs donne un coup de main chaque jour, assaut et renseignement d'abord
      ids.slice(0, Math.ceil(ids.length / 2)).forEach((p, i) => { if (E.conquestOf(s.village).campaign?.status === 'prep') act(now, p, 'prepare_campaign', { role: ['assault', 'intel', 'supply'][i % 3] }, undefined, last); });
    }
    const fought = s.village.life.conquest?.last?.day;
    const r = E.applyElapsedTime(s, new Date(start + (d + 1) * 86_400_000));
    s = r.snapshot;
    book(r.ledger, last);
    totals.min = Math.min(totals.min, s.village.treasury_eur);
    const n = s.village.life.army?.last;
    if (n) { totals.deserted += n.deserted; if (n.paid_eur < n.due_eur) totals.unpaid++; }
    const b = s.village.life.conquest?.last;
    if (b && b.day !== fought) {
      conquests.push({ d: d + 1, ...b });
      for (const [u, k] of Object.entries(b.losses)) totals.troopsLost += k * C.ARMY_UNITS.find((x) => x.id === u).price_eur;
    }
    if ([6, 29, NIGHTS - 1].includes(d)) marks[d + 1] = E.armyPower(s.village).total;
  }
  const a = E.armyOf(s.village);
  return { def, totals, a, conquests, power: E.armyPower(s.village), marks, treasury: s.village.treasury_eur };
}

const f = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
if (CONQUEST) {
  // Les batailles sont tirées au sort : 15 tirages par village, médiane (et étendue pour les nuits)
  const DRAWS = 15;
  const mid = (xs) => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)];
  const night = (xs) => {
    const ok = xs.filter((x) => x !== null);
    if (ok.length === 0) return 'jamais';
    const span = `${Math.min(...ok)}–${Math.max(...ok)}`;
    return ok.length > DRAWS / 2 ? `nuit ${mid(xs.map((x) => x ?? Infinity))} (${span}${ok.length < DRAWS ? `, ${ok.length}/${DRAWS}` : ''})` : `${ok.length} tirages sur ${DRAWS} (${span})`;
  };
  console.log(`| Village (${NIGHTS} nuits, Acte III) | Puissance J7 / J30 / J${NIGHTS} | Alt Urgell | Toute l’Andorre | Province de Lleida | Territoires à J${NIGHTS} | Batailles gagnées / perdues | Tribut / nuit (fin) | Troupes perdues | Solde ÷ recettes (14 derniers jours) | Caisse la plus basse → fin |`);
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const def of VILLAGES) {
    const runs = Array.from({ length: DRAWS }, (_, i) => run(def, i));
    const wonOf = (r) => r.conquests.filter((x) => x.won);
    const done = (r, prefix) => { const w = wonOf(r).filter((x) => x.target.startsWith(prefix)); return w.length === E.TERRITORIES.filter((t) => t.id.startsWith(prefix)).length ? w.at(-1).d : null; };
    const m = (fn) => f(mid(runs.map(fn)));
    console.log(`| ${def.name} | ${Object.keys(runs[0].marks).map((k) => m((r) => r.marks[k])).join(' / ')} | ${night(runs.map((r) => wonOf(r).find((x) => x.target === 'ES-25-04')?.d ?? null))} | ${night(runs.map((r) => done(r, 'AD-')))} | ${night(runs.map((r) => done(r, 'ES-25-')))} | ${m((r) => wonOf(r).length)}/${E.TERRITORIES.length} | ${m((r) => wonOf(r).length)} / ${m((r) => r.conquests.length - wonOf(r).length)} | ${m((r) => wonOf(r).reduce((n, x) => n + E.territoryTribute(E.findTerritory(x.target)), 0))} € | ${m((r) => r.totals.troopsLost)} € | ${m((r) => (100 * r.totals.lastPay) / Math.max(1, r.totals.lastIncome))} % | ${m((r) => r.totals.min)} → ${m((r) => r.treasury)} € |`);
  }
  process.exit(0);
}
console.log(`| Village (${NIGHTS} nuits) | Recettes / jour | Solde / nuit (fin) | Solde ÷ recettes (14 derniers jours) | Achats militaires | Troupes | Puissance J7 / J30 / J${NIGHTS} | Caisse la plus basse → fin | Nuits impayées | Désertions |`);
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const def of VILLAGES) {
  const r = run(def);
  const troops = C.ARMY_UNITS.filter((u) => r.a.units[u.id]).map((u) => `${r.a.units[u.id]} ${u.icon}`).join(' ') || '—';
  console.log(`| ${def.name} (Acte ${'I'.repeat(def.act)}) | ${f(r.totals.income / NIGHTS)} € | ${f(E.armyPay(r.a.units))} € | ${Math.round((100 * r.totals.lastPay) / Math.max(1, r.totals.lastIncome))} % | ${f(r.totals.buys)} € | ${troops}, caserne ${r.a.barracks.level} | ${Object.values(r.marks).map(f).join(' / ')} | ${f(r.totals.min)} → ${f(r.treasury)} € | ${r.totals.unpaid} | ${r.totals.deserted} |`);
}
