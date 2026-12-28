#!/usr/bin/env node
/**
 * Équilibrage de l'armée [GDD §5.24] : 60 nuits jouées par le vrai moteur pour un village pauvre,
 * moyen et riche. La caisse vit de ses recettes réelles (coffre relevé, loyers, installations,
 * sociétés, marché, gîte…) ; le village recrute dès que la caisse le permet, et s'entraîne.
 * Recettes = écritures positives de la caisse au grand livre ; solde = écritures de l'armée.
 * Avec --conquest [GDD §5.25] : mêmes villages à l'Acte III, qui enchaînent aussi les campagnes (Alt Urgell,
 * Andorre, province de Lleida, puis l'Espagne et la France) sur tous les fronts ouverts, dès que les chances
 * dépassent 55 % avant préparation (25 % après 10 jours sans bataille : un village pauvre finit par tenter le coup).
 * L'Espagne passe avant la France ; quand les chances sont bonnes partout, on va vers la capitale. Garnisons automatiques, contre-attaques défendues par la moitié des joueurs.
 * Batailles tirées au sort : médiane de plusieurs tirages (15 jusqu'à 60 nuits, 7 au-delà), un processus par village.
 * Au-delà de 200 nuits (V9.3), un second tableau montre l'Europe, le monde, la tension, les coalitions et les régimes :
 * annexion si le monde est calme (tension < 30), alliance s'il est tendu (> 45), protectorat entre les deux ; un joueur
 * calme les ambassades au-dessus de 45, trois quand une coalition est annoncée.
 * Usage : node scripts/simulate-army.mjs [nuits] [--conquest]
 */
import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const E = await import(pathToFileURL(join(root, 'src', 'engine', 'index.ts')).href);
const { seedSnapshot } = await import(pathToFileURL(join(root, 'tests', 'fixtures.ts')).href);
const NIGHTS = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a))) || 60;
const CONQUEST = process.argv.includes('--conquest');
const ONLY = process.argv.find((a) => a.startsWith('--village='))?.slice(10);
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

/** Frontières jusqu'à la capitale du pays : à chances égales, on s'en rapproche. */
const toCapital = {};
if (CONQUEST) for (const cap of E.TERRITORIES.filter((t) => t.capital)) {
  toCapital[cap.id] = 0;
  for (const ring = [cap]; ring.length > 0;) {
    const t = ring.shift();
    for (const n of t.neighbors.map(E.findTerritory)) if (n?.country === cap.country && !(n.id in toCapital)) { toCapital[n.id] = toCapital[t.id] + 1; ring.push(n); }
  }
}
for (const t of CONQUEST ? E.TERRITORIES : []) toCapital[t.id] ??= 99;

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
  const totals = { income: 0, pay: 0, buys: 0, min: Infinity, deserted: 0, unpaid: 0, lastPay: 0, lastIncome: 0, conquest: 0, troopsLost: 0, lost: 0, held: 0, coalitions: 0, coalitionLost: 0, tensionMax: 0, tensionSum: 0, strikes: 0 };
  const miles = {};
  let idle = 0;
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
    s.village.morale_pct = Math.max(50, s.village.morale_pct); // les joueurs s'occupent aussi de leur village
    s.village.low_viability_seasons = 0; // et ils accueillent des habitants : pas de fin de partie par extinction
    const ids = s.players.filter((p) => p.is_active_slot).slice(0, def.players).map((p) => p.id);
    for (let k = 0; k < def.collects; k++) act(new Date(now.getTime() + k * 12 * 3_600_000 - (k ? 60_000 : 0)), ids[0], 'collect_village_vault', {}, undefined, last);
    if (E.currentContract(s.village)) act(now, ids[1], 'work_public_contract', {}, undefined, last);
    act(now, ids[0], 'market_sell_all', {}, undefined, last);
    // Achat le plus puissant possible en gardant un tiers de la caisse, puis la caserne quand elle est pleine
    const day = E.dayKey(now);
    if (!E.armyOf(s.village).order) {
      const v2 = s.village;
      const full = E.barracksCount(E.armyOf(v2).units) >= E.armyOf(v2).barracks.cap;
      if (full && !E.barracksBlocker(v2) && E.nextBarracks(v2).cost_eur < v2.treasury_eur * 0.66) act(now, ids[0], 'upgrade_barracks', {}, undefined, last);
      else {
        const fleet = CONQUEST ? E.attackableTerritories(v2).reduce((n, t) => Math.max(n, E.shipsNeeded(t, new Set(Object.keys(E.conquestOf(v2).held)))), 0) : 0;
        const wanted = C.ARMY_UNITS.filter((u) => (u.id === 'ship' ? E.armyOf(v2).units.ship < fleet : !full));
        for (const u of wanted.reverse()) {
          const qty = Math.min(u.id === 'ship' ? 1 : 10, Math.floor((v2.treasury_eur * 0.25) / u.price_eur));
          if (qty >= 1 && !E.recruitBlocker(v2, u.id, qty)) { act(now, ids[0], 'recruit_troops', { unit: u.id }, qty, last); break; }
        }
      }
    }
    if (E.armyOf(s.village).order) for (const p of s.players.filter((x) => x.is_active_slot)) if (E.armyOf(s.village).order) act(now, p.id, 'vote_army_order', { answer: 'yes' }, undefined, last);
    for (const p of ids.slice(0, 3)) if (!E.drillBlocker(s.village, p, day)) act(now, p, 'train_troops', {}, undefined, last);
    for (const p of ids) act(now, p, 'develop_pole', {}, undefined, last);
    if (CONQUEST) {
      // Ces villages ne cultivent rien : la caisse achète aussi leurs rations et leur gasoil
      const buy = (catalog_item_id) => {
        const g = E.performAction(s, { action_code: 'buy_supplies', actor_id: ids[0], catalog_item_id, quantity: 1 }, now);
        if (g.ok) { s = g.snapshot; book(g.ledger, last); }
        return g.ok;
      };
      for (let k = 0; k < 3 && s.village.fuel_stock_l < 300; k++) if (!buy('andorre_gasoil')) break;
      for (let k = 0; k < 20 && s.village.food_rations < 200 + E.troopCount(E.armyOf(s.village).units); k++) if (!buy('andorre_conserves')) break;
      const voters = s.players.filter((x) => x.is_active_slot);
      const { tension, coalition } = E.conquestOf(s.village);
      totals.tensionMax = Math.max(totals.tensionMax, tension);
      totals.tensionSum += tension;
      for (const t of E.conquestOf(s.village).treaties) {
        const regime = tension < 30 ? 'annex' : tension > 45 ? 'ally' : 'protect';
        for (const p of voters) if (E.conquestOf(s.village).treaties.some((x) => x.country === t.country)) act(now, p.id, 'vote_treaty', { country: t.country, regime }, undefined, last);
      }
      for (const p of [...ids].reverse().slice(0, process.env.NOCALL ? 0 : coalition ? 3 : tension > 45 ? 1 : 0)) {
        s.players.find((x) => x.id === p).action_points ||= 1; // personne ne soigne ces joueurs dans la simulation : ils finissent sans énergie
        act(now, p, 'ease_tension', {}, undefined, last);
      }
      for (let front = 0; front < E.maxFronts(s.village); front++) {
        const target = E.attackableTerritories(s.village)
          .map((t) => ({ t, chance: E.battleOdds(s.village, t).chance, rank: t.id === 'ES-25-04' ? 0 : t.country === 'AD' ? 1 : t.country === 'ES' ? 2 : 3 + E.ZONES.findIndex((z) => z.id === E.zoneOf(t.country)) }))
          .filter((x) => x.chance >= (d - idle < 10 || d < 30 ? 55 : 25) && !E.launchBlocker(s.village, x.t.id, day))
          .sort((x, y) => x.rank - y.rank || (x.chance >= 70 && y.chance >= 70 ? toCapital[x.t.id] - toCapital[y.t.id] : 0) || y.chance - x.chance)[0];
        if (!target) break;
        const params = { territory: target.t.id };
        act(now, ids[0], 'launch_campaign', params, undefined, last);
        for (const p of voters) if (E.conquestOf(s.village).campaigns.some((k) => k.target === target.t.id && k.status === 'vote')) act(now, p.id, 'vote_campaign', { answer: 'yes', ...params }, undefined, last);
      }
      // La moitié des joueurs donne un coup de main chaque jour : défense annoncée, puis assaut et renseignement
      const half = ids.slice(0, Math.ceil(ids.length / 2));
      for (const p of half) if (!E.defendBlocker(s.village, p, day)) act(now, p, 'defend_territory', {}, undefined, last);
      half.forEach((p, i) => { if (!E.prepareBlocker(s.village, p, day)) act(now, p, 'prepare_campaign', { role: ['assault', 'intel', 'supply'][i % 3] }, undefined, last); });
    }
    const before = CONQUEST ? E.conquestOf(s.village) : null;
    const r = E.applyElapsedTime(s, new Date(start + (d + 1) * 86_400_000));
    s = r.snapshot;
    book(r.ledger, last);
    totals.min = Math.min(totals.min, s.village.treasury_eur);
    const n = s.village.life.army?.last;
    if (n) { totals.deserted += n.deserted; if (n.paid_eur < n.due_eur) totals.unpaid++; }
    if (before) {
      const after = E.conquestOf(s.village);
      const share = E.conquestProgress(s.village);
      const mark = (id, ok) => { if (ok) miles[id] ??= d + 1; };
      mark('alt', !!after.held['ES-25-04']);
      for (const p of share) mark(p.id, p.fallen);
      for (const z of NIGHTS > 200 ? E.zoneProgress(s.village) : []) mark(z.id, z.held === z.total);
      for (const t of after.held && (s.village.life.conquest?.titles ?? [])) mark(`t${t}`, true);
      const lc = s.village.life.conquest?.last_coalition;
      if (lc && lc.day !== totals.lastCoalition) { totals.lastCoalition = lc.day; totals.coalitions++; totals.coalitionLost += lc.lost.length; }
      if (s.village.life.conquest?.strike?.day !== totals.lastStrike) { totals.lastStrike = s.village.life.conquest.strike.day; totals.strikes++; }
      if (after.wins + after.defeats > before.wins + before.defeats) idle = d;
      totals.wins = after.wins;
      totals.defeats = after.defeats;
      totals.lost += Object.keys(before.held).filter((id) => !after.held[id]).length;
      totals.held = Object.keys(after.held).length;
    }
    if ([6, 29, ...(NIGHTS > 90 ? [89] : []), NIGHTS - 1].includes(d)) marks[d + 1] = E.armyPower(s.village).total;
  }
  const a = E.armyOf(s.village);
  return { def, totals, a, miles, power: E.armyPower(s.village), marks, treasury: s.village.treasury_eur, tribute: E.conquestTribute(s.village) - E.guardsCost(s.village), world: CONQUEST ? E.worldPct(s.village) : 0, regimes: Object.values(s.village.life.conquest?.regimes ?? {}) };
}

const f = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
if (CONQUEST) {
  const DRAWS = Number(process.env.DRAWS) || (NIGHTS > 200 ? 3 : NIGHTS > 90 ? 7 : 15);
  const head = [`Village (${NIGHTS} nuits, Acte III)`, `Puissance J7 / J30 / ${NIGHTS > 90 ? 'J90 / ' : ''}J${NIGHTS}`, 'Alt Urgell', 'Andorre', 'Province de Lleida', 'Espagne', 'France', 'Territoires', 'Gagnées / perdues', 'Repris ou révoltés', 'Tribut net / nuit', 'Solde ÷ recettes (14 derniers jours)', 'Caisse la plus basse → fin'];
  if (!ONLY) {
    const rows = await Promise.all(VILLAGES.map((d) => promisify(execFile)(process.execPath, [fileURLToPath(import.meta.url), String(NIGHTS), '--conquest', `--village=${d.name}`])));
    console.log(`| ${head.join(' | ')} |\n|${head.map(() => '---|').join('')}`);
    const lines = rows.map((r) => r.stdout.trim().split('\n'));
    for (const l of lines) console.log(l[0]);
    if (NIGHTS > 200) {
      const h2 = ['Village', 'Europe de l’Ouest', 'du Sud', 'du Nord et de l’Est', '10 %', '25 %', '50 %', '75 %', '100 %', 'Monde à la fin', 'Tension moyenne / max', 'Coalitions (territoires perdus)', 'Grèves', 'Annexions / protectorats / alliances', 'Puissance (dont alliés)'];
      console.log(`\n| ${h2.join(' | ')} |\n|${h2.map(() => '---|').join('')}`);
      for (const l of lines) console.log(l[1]);
    }
    for (const l of lines) for (const x of l.slice(NIGHTS > 200 ? 2 : 1)) console.log(x);
    process.exit(0);
  }
  const def = VILLAGES.find((d) => d.name === ONLY);
  const runs = Array.from({ length: DRAWS }, (_, i) => run(def, i));
  const mid = (xs) => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)];
  const m = (fn) => f(mid(runs.map(fn)));
  const night = (id) => {
    const xs = runs.map((r) => r.miles[id] ?? Infinity);
    const ok = xs.filter(Number.isFinite);
    if (ok.length === 0) return '—';
    return ok.length > DRAWS / 2 ? `nuit ${mid(xs)} (${Math.min(...ok)}–${Math.max(...ok)})` : `${ok.length} tirages sur ${DRAWS}`;
  };
  const cells = [
    def.name, Object.keys(runs[0].marks).map((k) => m((r) => r.marks[k])).join(' / '), ...['alt', 'AD', 'LLEIDA', 'ES', 'FR'].map(night),
    `${m((r) => r.totals.held)}/${E.TERRITORIES.length}`, `${m((r) => r.totals.wins)} / ${m((r) => r.totals.defeats)}`, m((r) => r.totals.lost), `${m((r) => r.tribute)} €`,
    `${m((r) => (100 * r.totals.lastPay) / Math.max(1, r.totals.lastIncome))} %`, `${m((r) => r.totals.min)} → ${m((r) => r.treasury)} €`,
  ];
  console.log(`| ${cells.join(' | ')} |`);
  if (NIGHTS > 200) {
    const n = (r, id) => r.regimes.filter((x) => x === id).length;
    console.log(`| ${[def.name, ...['we', 'se', 'ne', 't10', 't25', 't50', 't75', 't100'].map(night), `${m((r) => r.world)} %`, `${m((r) => r.totals.tensionSum / NIGHTS)} / ${m((r) => r.totals.tensionMax)}`, `${m((r) => r.totals.coalitions)} (${m((r) => r.totals.coalitionLost)})`, m((r) => r.totals.strikes), ['annex', 'protect', 'ally'].map((id) => m((r) => n(r, id))).join(' / '), `${m((r) => r.power.total)} (${m((r) => r.power.allies)})`].join(' | ')} |`);
  }
  if (process.env.TROOPS) for (const r of runs.slice(0, 2)) console.log(JSON.stringify(r.a.units), 'caserne', r.a.barracks.level, 'xp', Math.round(r.a.xp), 'moral', Math.round(r.a.morale), JSON.stringify(r.miles), 'achats', f(r.totals.buys), 'recettes', f(r.totals.income));
  process.exit(0);
}
console.log(`| Village (${NIGHTS} nuits) | Recettes / jour | Solde / nuit (fin) | Solde ÷ recettes (14 derniers jours) | Achats militaires | Troupes | Puissance J7 / J30 / J${NIGHTS} | Caisse la plus basse → fin | Nuits impayées | Désertions |`);
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const def of VILLAGES) {
  const r = run(def);
  const troops = C.ARMY_UNITS.filter((u) => r.a.units[u.id]).map((u) => `${r.a.units[u.id]} ${u.icon}`).join(' ') || '—';
  console.log(`| ${def.name} (Acte ${'I'.repeat(def.act)}) | ${f(r.totals.income / NIGHTS)} € | ${f(E.armyPay(r.a.units))} € | ${Math.round((100 * r.totals.lastPay) / Math.max(1, r.totals.lastIncome))} % | ${f(r.totals.buys)} € | ${troops}, caserne ${r.a.barracks.level} | ${Object.values(r.marks).map(f).join(' / ')} | ${f(r.totals.min)} → ${f(r.treasury)} € | ${r.totals.unpaid} | ${r.totals.deserted} |`);
}
