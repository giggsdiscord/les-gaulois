#!/usr/bin/env node
/**
 * Équilibrage de l'armée [GDD §5.24] : 60 nuits jouées par le vrai moteur pour un village pauvre,
 * moyen et riche. La caisse vit de ses recettes réelles (coffre relevé, loyers, installations,
 * sociétés, marché, gîte…) ; le village recrute dès que la caisse le permet, et s'entraîne.
 * Recettes = écritures positives de la caisse au grand livre ; solde = écritures de l'armée.
 * Usage : node scripts/simulate-army.mjs [nuits]
 */
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const E = await import(pathToFileURL(join(root, 'src', 'engine', 'index.ts')).href);
const { seedSnapshot } = await import(pathToFileURL(join(root, 'tests', 'fixtures.ts')).href);
const NIGHTS = Number(process.argv[2]) || 60;
const C = E.constants;

/** Trois villages : ce qui est déjà en place, combien de joueurs actifs et ce qu'ils visent. */
const VILLAGES = [
  { name: 'Pauvre', act: 1, treasury: 3000, players: 2, collects: 1, installs: ['roadside_stall'], net: 0, companies: [], roofs: false, gite: false, energy: 1 },
  { name: 'Moyen', act: 2, treasury: 15000, players: 4, collects: 2, installs: ['roadside_stall', 'bread_round', 'livestock_produce'], net: 2, companies: ['enjie_solaire', 'capgemeaux'], roofs: true, gite: true, energy: 3 },
  { name: 'Riche', act: 3, treasury: 80000, players: 7, collects: 2, installs: ['roadside_stall', 'bread_round', 'livestock_produce', 'power_resale', 'gite_booking', 'collector_stamps'], net: 3, companies: ['enjie_solaire', 'capgemeaux', 'perroquet_drones', 'hydrogaule', 'dassaut', 'mistrail'], roofs: true, gite: true, energy: 4 },
];

function run(def) {
  let s = seedSnapshot();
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
  const totals = { income: 0, pay: 0, buys: 0, min: Infinity, deserted: 0, unpaid: 0, lastPay: 0, lastIncome: 0 };
  const book = (ledger, last) => {
    for (const l of ledger) {
      if (l.account !== 'treasury') continue;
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
    const r = E.applyElapsedTime(s, new Date(start + (d + 1) * 86_400_000));
    s = r.snapshot;
    book(r.ledger, last);
    totals.min = Math.min(totals.min, s.village.treasury_eur);
    const n = s.village.life.army?.last;
    if (n) { totals.deserted += n.deserted; if (n.paid_eur < n.due_eur) totals.unpaid++; }
    if ([6, 29, NIGHTS - 1].includes(d)) marks[d + 1] = E.armyPower(s.village).total;
  }
  const a = E.armyOf(s.village);
  return { def, totals, a, power: E.armyPower(s.village), marks, treasury: s.village.treasury_eur };
}

const f = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
console.log(`| Village (${NIGHTS} nuits) | Recettes / jour | Solde / nuit (fin) | Solde ÷ recettes (14 derniers jours) | Achats militaires | Troupes | Puissance J7 / J30 / J${NIGHTS} | Caisse la plus basse → fin | Nuits impayées | Désertions |`);
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const def of VILLAGES) {
  const r = run(def);
  const troops = C.ARMY_UNITS.filter((u) => r.a.units[u.id]).map((u) => `${r.a.units[u.id]} ${u.icon}`).join(' ') || '—';
  console.log(`| ${def.name} (Acte ${'I'.repeat(def.act)}) | ${f(r.totals.income / NIGHTS)} € | ${f(E.armyPay(r.a.units))} € | ${Math.round((100 * r.totals.lastPay) / Math.max(1, r.totals.lastIncome))} % | ${f(r.totals.buys)} € | ${troops}, caserne ${r.a.barracks.level} | ${Object.values(r.marks).map(f).join(' / ')} | ${f(r.totals.min)} → ${f(r.treasury)} € | ${r.totals.unpaid} | ${r.totals.deserted} |`);
}
