#!/usr/bin/env node
/**
 * Territoires de l'Europe et du monde [GDD §5.25, V9.3] → src/engine/worldTerritories.ts (généré, ne pas éditer).
 * À relancer seulement si le découpage (world-groups.mjs) ou une source change. Rien n'est écrit de mémoire :
 *
 * - Limites, donc voisinages (frontière commune) et traversées (plus courte distance entre deux côtes) :
 *   Natural Earth 10 m, domaine public.
 * - Populations des pays entiers : ONU, World Population Prospects 2024 (CC BY 3.0 IGO), au 1ᵉʳ juillet 2025.
 * - Italie, Suisse, Belgique, Allemagne, Autriche, Pays-Bas : Eurostat, demo_r_pjangrp3, au 1ᵉʳ janvier 2025.
 * - Portugal (districts) : INE, 2025, indicateur 0004167, repris par Wikipédia (en), « Districts of Portugal ».
 * - Royaume-Uni : ONS, estimations 2025 (Nomis, NM_2002_1). États-Unis : Census Bureau, NST-EST2025.
 * - Brésil : IBGE, estimations 2025 (agrégat 6579).
 * - Chine, Inde, Russie : part de chaque région (recensements 2020 et 2011 ; Rosstat 2021-2025 par Wikidata)
 *   appliquée au total de l'ONU pour 2025 : ce sont des estimations.
 * - Relief : écart type des altitudes (Terrain Tiles, AWS Open Data), même règle qu'en V9.2.
 *
 * Usage : node scripts/build-world-territories.mjs <dossier des sources> (outils : voir build-conquest-map.mjs)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, inflateSync } from 'node:zlib';
import { CN, IN, ISLES, RU, countryOf, territoryOf } from './world-groups.mjs';

const dir = resolve(process.argv[2] ?? 'contours-src');
mkdirSync(join(dir, 'tiles'), { recursive: true });
const require = createRequire(existsSync(join(dir, 'node_modules')) ? join(dir, 'x.js') : import.meta.url);
const tc = require('topojson-client');
const ts = require('topojson-server');

const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const wiki = (lang, page) => `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${page}&prop=wikitext&format=json`;
const SPARQL = 'SELECT ?iso ?pop ?date WHERE { ?item wdt:P300 ?iso . ?item p:P1082 ?s . ?s ps:P1082 ?pop . ?s a wikibase:BestRank . OPTIONAL { ?s pq:P585 ?date } FILTER(STRSTARTS(?iso,"RU-")) }';
const SOURCES = {
  'ne10.json': `${NE}ne_10m_admin_1_states_provinces.geojson`,
  'ne0.json': `${NE}ne_50m_admin_0_countries.geojson`,
  'wpp.csv.gz': 'https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz',
  'euro.json': 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_r_pjangrp3?format=JSON&lang=EN&sex=T&unit=NR&age=TOTAL&time=2025',
  'us.csv': 'https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/state/totals/NST-EST2025-ALLDATA.csv',
  'br.json': 'https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/2025/variaveis/9324?localidades=N2%5Ball%5D',
  'uk.json': 'https://www.nomisweb.co.uk/api/v01/dataset/NM_2002_1.data.json?geography=2013265921...2013265932&date=latest&gender=0&c_age=200&measures=20100',
  'pt.json': wiki('en', 'Districts_of_Portugal'),
  'in.json': wiki('en', '2011_census_of_India'),
  'cn.json': wiki('en', '2020_Chinese_census'),
  'ru.json': `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(SPARQL)}`,
};
const get = async (url) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'conquest-map-builder/1.0' } });
  if (!r.ok) throw new Error(`${url} : ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
};
await Promise.all(Object.entries(SOURCES).map(async ([name, url]) => {
  if (!existsSync(join(dir, name))) writeFileSync(join(dir, name), await get(url));
}));
const text = (name) => readFileSync(join(dir, name), 'utf8');
const json = (name) => JSON.parse(text(name));
const table = (name) => json(name).parse.wikitext['*'];
const int = (s) => Number(String(s).replace(/\D/g, ''));
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------------------
// Populations
// ---------------------------------------------------------------------------
const cells = (l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => m[2] ?? m[1]);
const iso2 = { XKX: 'XK' };
const un = {};
for (const line of gunzipSync(readFileSync(join(dir, 'wpp.csv.gz'))).toString('utf8').split('\n')) {
  if (!line.includes(',2025,')) continue;
  const c = cells(line);
  if (!c[3] || c[12] !== '2025') continue;
  iso2[c[3]] ??= c[4];
  un[c[3]] = Math.round(Number(c[14]) * 1000);
}
const pop = {};
for (const [a3, n] of Object.entries(un)) pop[iso2[a3]] = n;
for (const [id, list] of Object.entries(ISLES)) pop[id] = sum(list.map((x) => un[x] ?? 0));

const eu = json('euro.json');
const euGeo = eu.dimension.geo.category.index;
const euTime = eu.size.at(-1);
const nuts = (code) => {
  const n = eu.value[euGeo[code] * euTime + eu.dimension.time.category.index['2025']];
  if (!n) throw new Error(`Eurostat : ${code}`);
  return n;
};
/** Code du jeu (ISO 3166-2) → code NUTS 2024. */
const NUTS = {
  IT: { 21: 'ITC1', 23: 'ITC2', 25: 'ITC4', 32: 'ITH1 ITH2', 34: 'ITH3', 36: 'ITH4', 42: 'ITC3', 45: 'ITH5', 52: 'ITI1', 55: 'ITI2', 57: 'ITI3', 62: 'ITI4', 65: 'ITF1', 67: 'ITF2', 72: 'ITF3', 75: 'ITF4', 77: 'ITF5', 78: 'ITF6', 82: 'ITG1', 88: 'ITG2' },
  CH: { VD: 'CH011', VS: 'CH012', GE: 'CH013', BE: 'CH021', FR: 'CH022', SO: 'CH023', NE: 'CH024', JU: 'CH025', BS: 'CH031', BL: 'CH032', AG: 'CH033', ZH: 'CH040', GL: 'CH051', SH: 'CH052', AR: 'CH053', AI: 'CH054', SG: 'CH055', GR: 'CH056', TG: 'CH057', LU: 'CH061', UR: 'CH062', SZ: 'CH063', OW: 'CH064', NW: 'CH065', ZG: 'CH066', TI: 'CH070' },
  BE: { BRU: 'BE10', VAN: 'BE21', VLI: 'BE22', VOV: 'BE23', VBR: 'BE24', VWV: 'BE25', WBR: 'BE31', WHT: 'BE32', WLG: 'BE33', WLX: 'BE34', WNA: 'BE35' },
  DE: { BW: 'DE1', BY: 'DE2', BE: 'DE3', BB: 'DE4', HB: 'DE5', HH: 'DE6', HE: 'DE7', MV: 'DE8', NI: 'DE9', NW: 'DEA', RP: 'DEB', SL: 'DEC', SN: 'DED', ST: 'DEE', SH: 'DEF', TH: 'DEG' },
  AT: { 1: 'AT11', 3: 'AT12', 9: 'AT13', 2: 'AT21', 6: 'AT22', 4: 'AT31', 5: 'AT32', 7: 'AT33', 8: 'AT34' },
  NL: { GR: 'NL11', FR: 'NL12', DR: 'NL13', OV: 'NL21', GE: 'NL22', FL: 'NL23', NH: 'NL32', ZE: 'NL34', UT: 'NL35', ZH: 'NL36', NB: 'NL41', LI: 'NL42' },
};
for (const [cc, map] of Object.entries(NUTS)) {
  for (const [k, codes] of Object.entries(map)) pop[`${cc}-${k}`] = sum(codes.split(' ').map(nuts));
  const total = sum(Object.keys(map).map((k) => pop[`${cc}-${k}`]));
  if (total !== nuts(cc)) throw new Error(`${cc} : ${total} au lieu de ${nuts(cc)}`);
}
for (const o of json('uk.json').obs) pop[{ W92000004: 'GB-WLS', S92000003: 'GB-SCT', N92000002: 'GB-NIR' }[o.geography.geogcode] ?? `GB-${o.geography.geogcode}`] = o.obs_value.value;
const us = text('us.csv').split(/\r?\n/).map(cells);
const y25 = us[0].indexOf('POPESTIMATE2025');
for (const c of us) if (c[0].replace(/^0+/, '') === '20') pop[`US-${c[1]}`] = Number(c[y25]);
for (const s of json('br.json')[0].resultados[0].series) pop[`BR-${s.localidade.id}`] = Number(s.serie['2025']);

const PT = { Aveiro: '01', Beja: '02', Braga: '03', Bragança: '04', 'Castelo Branco': '05', Coimbra: '06', Évora: '07', Faro: '08', Guarda: '09', Leiria: 10, Lisbon: 11, Portalegre: 12, Porto: 13, Santarém: 14, Setúbal: 15, 'Viana do Castelo': 16, 'Vila Real': 17, Viseu: 18, Azores: 20, Madeira: 30 };
for (const row of table('pt.json').split('|-').slice(1)) {
  const name = row.match(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/)?.[1];
  const nums = row.split('\n|').slice(1).map((x) => x.trim()).filter((x) => /^[\d,]+$/.test(x));
  if (name in PT) pop[`PT-${PT[name]}`] = int(nums[3]);
}
/** Parts d'un recensement appliquées au total de l'ONU pour 2025. */
function share(cc, a3, parts) {
  const total = sum(Object.values(parts));
  console.log(`${cc} : somme de la source ${total.toLocaleString('fr-FR')}, ONU 2025 ${un[a3].toLocaleString('fr-FR')}`);
  for (const [k, n] of Object.entries(parts)) pop[`${cc}-${k}`] = Math.round((un[a3] * n) / total);
}
const group = (list, by) => {
  const out = {};
  for (const [k, n] of list) {
    if (!by[k] || !n) throw new Error(`Région inconnue : ${k} ${n}`);
    out[by[k]] = (out[by[k]] ?? 0) + n;
  }
  return out;
};
const INDIA = { 'Uttar Pradesh': 'UP', Maharashtra: 'MH', Bihar: 'BR', 'West Bengal': 'WB', 'Andhra Pradesh': 'AP', 'Madhya Pradesh': 'MP', 'Tamil Nadu': 'TN', Rajasthan: 'RJ', Karnataka: 'KA', Gujarat: 'GJ', Odisha: 'OR', Kerala: 'KL', Jharkhand: 'JH', Assam: 'AS', Punjab: 'PB', Chhattisgarh: 'CT', Haryana: 'HR', Delhi: 'DL', 'Jammu and Kashmir': 'JK', Uttarakhand: 'UT', 'Himachal Pradesh': 'HP', Tripura: 'TR', Meghalaya: 'ML', Manipur: 'MN', Nagaland: 'NL', Goa: 'GA', 'Arunachal Pradesh': 'AR', Puducherry: 'PY', Mizoram: 'MZ', Chandigarh: 'CH', Sikkim: 'SK', 'Andaman and Nicobar Islands': 'AN', 'Dadra and Nagar Haveli': 'DN', 'Daman and Diu': 'DD', Lakshadweep: 'LD' };
const inRows = table('in.json').split('\n|-').flatMap((row) => {
  const at = (n) => row.indexOf(n);
  const name = Object.keys(INDIA).filter((n) => at(n) >= 0 && at(n) < 90).sort((a, b) => at(a) - at(b) || b.length - a.length)[0];
  const n = row.match(/\n\|\s*(?:State|UT|Union [Tt]erritory|NCT)[^\n]*\n\|\s*([\d,]{5,})/);
  return name && n ? [[INDIA[name], int(n[1])]] : [];
});
if (new Set(inRows.map((r) => r[0])).size !== Object.keys(INDIA).length || inRows.length !== Object.keys(INDIA).length) throw new Error(`Inde : ${inRows.length} lignes`);
share('IN', 'IND', group(inRows, IN));
const CHINA = { Beijing: 'BJ', Tianjin: 'TJ', Hebei: 'HE', Shanxi: 'SX', 'Inner Mongolia': 'NM', Liaoning: 'LN', Jilin: 'JL', Heilongjiang: 'HL', Shanghai: 'SH', Jiangsu: 'JS', Zhejiang: 'ZJ', Anhui: 'AH', Fujian: 'FJ', Jiangxi: 'JX', Shandong: 'SD', Henan: 'HA', Hubei: 'HB', Hunan: 'HN', Guangdong: 'GD', Guangxi: 'GX', Hainan: 'HI', Chongqing: 'CQ', Sichuan: 'SC', Guizhou: 'GZ', Yunnan: 'YN', Tibet: 'XZ', Shaanxi: 'SN', Gansu: 'GS', Qinghai: 'QH', Ningxia: 'NX', Xinjiang: 'XJ' };
const cnRows = Object.entries(CHINA).map(([name, k]) => {
  const m = table('cn.json').match(new RegExp(`\\[\\[(?:[^\\]|]*\\|)?${name}[^\\]]*\\]\\]\\s*\\n?\\|\\|\\s*([\\d,]{7,})`));
  if (!m) throw new Error(`Chine : ${name}`);
  return [k, int(m[1])];
});
share('CN', 'CHN', group(cnRows, CN));
pop['CN-4'] += un.HKG + un.MAC;
const ru = {};
for (const b of json('ru.json').results.bindings) {
  const k = b.iso.value.slice(3);
  const d = b.date?.value ?? '';
  // Les provinces de l'Arctique russe sont comptées à part (NEN, KHM, YAN)
  if (!ru[k] || d > ru[k][0]) ru[k] = [d, Number(b.pop.value)];
}
// L'oblast de Tioumen de Wikidata compte aussi Khantys-Mansis et Iamalie
if (ru.TYU[1] > 3e6) ru.TYU[1] -= ru.KHM[1] + ru.YAN[1];
share('RU', 'RUS', group(Object.entries(ru).map(([k, [, n]]) => [k, n]), RU));

// ---------------------------------------------------------------------------
// Limites communes et côtes
// ---------------------------------------------------------------------------
const byId = new Map();
const land = json('ne10.json').features.filter((f) => f.geometry);
for (const f of land) {
  const id = territoryOf(f.properties, iso2);
  if (id) byId.set(id, [...(byId.get(id) ?? []), f]);
}
const ids = [...byId.keys()].sort();
const topo = ts.topology({ d: { type: 'FeatureCollection', features: ids.flatMap((id) => byId.get(id).map((f) => ({ type: 'Feature', id, properties: {}, geometry: f.geometry }))) } });
const owners = new Map();
topo.objects.d.geometries.forEach((g) => {
  const walk = (a) => (typeof a === 'number' ? owners.set(a < 0 ? ~a : a, (owners.get(a < 0 ? ~a : a) ?? new Set()).add(g.id)) : a.forEach(walk));
  walk(g.arcs);
});
const near = new Map(ids.map((id) => [id, new Set()]));
const coast = new Map(ids.map((id) => [id, []]));
const uses = new Map();
topo.objects.d.geometries.forEach((g) => (function walk(a) { typeof a === 'number' ? uses.set(a < 0 ? ~a : a, (uses.get(a < 0 ? ~a : a) ?? 0) + 1) : a.forEach(walk); })(g.arcs));
for (const [arc, set] of owners) {
  if (set.size > 1) for (const a of set) for (const b of set) if (a !== b) near.get(a).add(b);
  if (uses.get(arc) === 1) coast.get([...set][0]).push(...topo.arcs[arc]);
}
// Kazungula : 150 m de frontière que Natural Earth réduit à un point (seul écart avec la liste mledoze/countries, ODbL)
near.get('BW').add('ZM');
near.get('ZM').add('BW');
const RAD = Math.PI / 180;
/** Points de côte, en coordonnées sur la sphère, au plus 500 par territoire. */
const shore = new Map([...coast].map(([id, pts]) => {
  const step = Math.max(1, Math.floor(pts.length / 500));
  return [id, pts.filter((_, i) => i % step === 0).map(([lon, lat]) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)])];
}));
const km = (a, b) => {
  let best = 4;
  for (const p of shore.get(a)) for (const q of shore.get(b)) best = Math.min(best, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2);
  return Math.round(2 * Math.asin(Math.sqrt(best) / 2) * 6371);
};

// ---------------------------------------------------------------------------
// Zones, noms
// ---------------------------------------------------------------------------
const ZONES = {
  home: 'ES AD FR',
  we: 'PT GI CH LI MC LU BE NL DE AT GB IE',
  se: 'IT SM VA MT SI HR BA RS ME XK AL MK GR CY BG RO',
  ne: 'DK NO SE FI IS EE LV LT PL CZ SK HU BY UA MD RU',
  me: 'MA EH DZ TN LY EG TR GE AM AZ SY LB IL PS JO SA IQ KW BH QA AE OM YE IR',
  af: 'MR SN GM GW GN SL LR CI GH TG BJ NG NE BF ML CV CM TD CF GQ GA CG CD ST AO SD SS ER DJ ET SO KE UG RW BI TZ MW MZ ZM ZW BW NA ZA LS SZ MG XI',
  as: 'KZ UZ TM KG TJ AF PK IN NP BT BD LK MV MM TH LA KH VN MY SG BN ID TL PH CN MN KP KR JP TW',
  na: 'US CA GL MX GT BZ SV HN NI CR PA CU JM HT DO PR BS TT XA',
  sa: 'CO VE GY SR GF BR EC PE BO PY UY AR CL',
  oc: 'AU NZ PG SB VU FJ NC XP XM',
};
const zone = Object.fromEntries(Object.entries(ZONES).flatMap(([z, l]) => l.split(' ').map((c) => [c, z])));
const country = (id) => id.split('-')[0];

const REGION_NAMES = {
  'PT-04': 'Bragance', 'PT-11': 'Lisbonne', 'PT-20': 'Açores', 'PT-30': 'Madère',
  'IT-21': 'Piémont', 'IT-23': 'Vallée d’Aoste', 'IT-25': 'Lombardie', 'IT-32': 'Trentin-Haut-Adige', 'IT-34': 'Vénétie', 'IT-36': 'Frioul-Vénétie julienne', 'IT-42': 'Ligurie', 'IT-45': 'Émilie-Romagne', 'IT-52': 'Toscane', 'IT-55': 'Ombrie', 'IT-57': 'Marches', 'IT-62': 'Latium', 'IT-65': 'Abruzzes', 'IT-67': 'Molise', 'IT-72': 'Campanie', 'IT-75': 'Pouilles', 'IT-77': 'Basilicate', 'IT-78': 'Calabre', 'IT-82': 'Sicile', 'IT-88': 'Sardaigne',
  'CH-AG': 'Argovie', 'CH-AI': 'Appenzell Rhodes-Intérieures', 'CH-AR': 'Appenzell Rhodes-Extérieures', 'CH-BE': 'Berne', 'CH-BL': 'Bâle-Campagne', 'CH-BS': 'Bâle-Ville', 'CH-FR': 'Fribourg', 'CH-GE': 'Genève', 'CH-GL': 'Glaris', 'CH-GR': 'Grisons', 'CH-JU': 'Jura suisse', 'CH-LU': 'Lucerne', 'CH-NE': 'Neuchâtel', 'CH-NW': 'Nidwald', 'CH-OW': 'Obwald', 'CH-SG': 'Saint-Gall', 'CH-SH': 'Schaffhouse', 'CH-SO': 'Soleure', 'CH-SZ': 'Schwytz', 'CH-TG': 'Thurgovie', 'CH-TI': 'Tessin', 'CH-UR': 'Uri', 'CH-VD': 'Vaud', 'CH-VS': 'Valais', 'CH-ZG': 'Zoug', 'CH-ZH': 'Zurich',
  'BE-BRU': 'Bruxelles', 'BE-VAN': 'Anvers', 'BE-VLI': 'Limbourg belge', 'BE-VOV': 'Flandre-Orientale', 'BE-VBR': 'Brabant flamand', 'BE-VWV': 'Flandre-Occidentale', 'BE-WBR': 'Brabant wallon', 'BE-WHT': 'Hainaut', 'BE-WLG': 'Liège', 'BE-WLX': 'Luxembourg belge', 'BE-WNA': 'Namur',
  'DE-BB': 'Brandebourg', 'DE-BE': 'Berlin', 'DE-BW': 'Bade-Wurtemberg', 'DE-BY': 'Bavière', 'DE-HB': 'Brême', 'DE-HE': 'Hesse', 'DE-HH': 'Hambourg', 'DE-MV': 'Mecklembourg-Poméranie-Occidentale', 'DE-NI': 'Basse-Saxe', 'DE-NW': 'Rhénanie-du-Nord-Westphalie', 'DE-RP': 'Rhénanie-Palatinat', 'DE-SH': 'Schleswig-Holstein', 'DE-SL': 'Sarre', 'DE-SN': 'Saxe', 'DE-ST': 'Saxe-Anhalt', 'DE-TH': 'Thuringe',
  'AT-1': 'Burgenland', 'AT-2': 'Carinthie', 'AT-3': 'Basse-Autriche', 'AT-4': 'Haute-Autriche', 'AT-5': 'Salzbourg', 'AT-6': 'Styrie', 'AT-7': 'Tyrol', 'AT-8': 'Vorarlberg', 'AT-9': 'Vienne (Autriche)',
  'NL-DR': 'Drenthe', 'NL-FL': 'Flevoland', 'NL-FR': 'Frise', 'NL-GE': 'Gueldre', 'NL-GR': 'Groningue', 'NL-LI': 'Limbourg néerlandais', 'NL-NB': 'Brabant-Septentrional', 'NL-NH': 'Hollande-Septentrionale', 'NL-OV': 'Overijssel', 'NL-UT': 'Utrecht', 'NL-ZE': 'Zélande', 'NL-ZH': 'Hollande-Méridionale',
  'GB-E12000001': 'Nord-Est de l’Angleterre', 'GB-E12000002': 'Nord-Ouest de l’Angleterre', 'GB-E12000003': 'Yorkshire-et-Humber', 'GB-E12000004': 'Midlands de l’Est', 'GB-E12000005': 'Midlands de l’Ouest', 'GB-E12000006': 'Est de l’Angleterre', 'GB-E12000007': 'Grand Londres', 'GB-E12000008': 'Sud-Est de l’Angleterre', 'GB-E12000009': 'Sud-Ouest de l’Angleterre', 'GB-SCT': 'Écosse', 'GB-WLS': 'Pays de Galles', 'GB-NIR': 'Irlande du Nord',
  'US-1': 'Nord-Est des États-Unis', 'US-2': 'Midwest', 'US-3': 'Sud des États-Unis', 'US-4': 'Ouest des États-Unis',
  'BR-1': 'Nord du Brésil', 'BR-2': 'Nordeste du Brésil', 'BR-3': 'Sudeste du Brésil', 'BR-4': 'Sud du Brésil', 'BR-5': 'Centre-Ouest du Brésil',
  'RU-C': 'Russie centrale', 'RU-NW': 'Russie du Nord-Ouest', 'RU-S': 'Russie du Sud', 'RU-NC': 'Caucase du Nord', 'RU-V': 'Volga', 'RU-U': 'Oural', 'RU-SIB': 'Sibérie', 'RU-FE': 'Extrême-Orient russe',
  'CN-1': 'Chine du Nord', 'CN-2': 'Chine du Nord-Est', 'CN-3': 'Chine de l’Est', 'CN-4': 'Chine du Centre-Sud', 'CN-5': 'Chine du Sud-Ouest', 'CN-6': 'Chine du Nord-Ouest',
  'IN-N': 'Inde du Nord', 'IN-C': 'Inde centrale', 'IN-E': 'Inde de l’Est', 'IN-W': 'Inde de l’Ouest', 'IN-S': 'Inde du Sud', 'IN-NE': 'Inde du Nord-Est',
};
const COUNTRY_NAMES = { GI: 'Gibraltar', AU: 'Australie', XA: 'Petites îles des Caraïbes', XP: 'Polynésie', XM: 'Micronésie', XI: 'Îles du sud-ouest de l’océan Indien', XK: 'Kosovo', US: 'États-Unis', CN: 'Chine', GB: 'Royaume-Uni', NL: 'Pays-Bas', CZ: 'Tchéquie', FM: 'Micronésie', CG: 'Congo-Brazzaville', CD: 'Congo-Kinshasa', IE: 'Irlande', GF: 'Guyane', BS: 'Bahamas', GM: 'Gambie', EH: 'Sahara occidental', MM: 'Birmanie', PS: 'Palestine', KR: 'Corée du Sud', KP: 'Corée du Nord', CI: 'Côte d’Ivoire', SZ: 'Eswatini', TL: 'Timor oriental', MK: 'Macédoine du Nord', SY: 'Syrie', VA: 'Vatican', ST: 'Sao Tomé-et-Principe' };
const ne0 = Object.fromEntries(json('ne0.json').features.map((f) => [iso2[f.properties.ADM0_A3] ?? f.properties.ISO_A2_EH, f.properties.NAME_FR]));
const own10 = (id) => byId.get(id)[0].properties;
const nameOf = (id) => (REGION_NAMES[id] ?? (id.startsWith('PT-') ? own10(id).name : COUNTRY_NAMES[id] ?? ne0[id]))?.replace(/'/g, '’');

/** Article français, pour écrire « marcher sur la Bavière ». */
const BARE = 'MC SM CH-VD CU MT CY SG IL HT MG OM BH DJ TW GI PR ST LK TT DE-BE DE-HB DE-HH BE-BRU AT-9 AT-5 BE-VAN BE-WLG BE-WNA CH-BE CH-BL CH-BS CH-FR CH-GE CH-LU CH-NE CH-SG CH-SH CH-SO CH-SZ CH-UR CH-ZG CH-ZH CH-GL CH-AI CH-AR CH-NW CH-OW NL-UT'.split(' ');
const PLURAL = /^(Pays-Bas|États-Unis|Philippines|Maldives|Fidji|Bahamas|Açores|Marches|Abruzzes|Pouilles|Grisons|Petites îles|Îles|Midlands|Émirats)/;
const MASC_E = /^(Bade|Yorkshire|Cap|Mexique|Mozambique|Cambodge|Zimbabwe|Belize|Suriname|Molise|Tessin|Nordeste|Sud|Nord|Centre|Pays de|Caucase|Extrême)/;
const FEM = /^(Argovie|Frise|Zélande)/;
function theOf(id, name) {
  if (BARE.includes(id)) return id.startsWith('CH-') ? `le canton ${/^[AEIOUÉÎHaeiou]/.test(name) ? 'd’' : 'de '}${name}` : id.startsWith('BE-') && id !== 'BE-BRU' ? `la province ${/^[AO]/.test(name) ? 'd’' : 'de '}${name}` : name;
  if (id.startsWith('PT-') && !['PT-20', 'PT-30'].includes(id)) return `le district ${/^[AÉE]/.test(name) ? 'd’' : 'de '}${name}`;
  if (id === 'PT-30') return 'Madère';
  if (PLURAL.test(name)) return `les ${name.replace(/^(Petites|Îles)/, (x) => x.toLowerCase())}`;
  if (/^[AEIOUÉÎÈ]/.test(name)) return `l’${name}`;
  if (FEM.test(name)) return `la ${name}`;
  if (MASC_E.test(name)) return `le ${name}`;
  return /e(s?)$|e( |$|-)/.test(name.split(/[ -]/)[0]) || /^(Chine|Russie|Corée|Basse|Haute|Rhénanie|Flandre|Hollande|Côte|Nouvelle|Papouasie|Bosnie|Sierra|Volga|Guinée|Vallée|Arabie|République|Macédoine|Trinité)/.test(name) ? `la ${name}` : `le ${name}`;
}
const CAPITAL = 'PT-11 IT-62 CH-BE BE-BRU DE-BE AT-9 NL-NH GB-E12000007 US-3 BR-5 RU-C CN-1 IN-N'.split(' ');
const SPLIT = 'PT IT CH BE DE AT NL GB US BR RU CN IN'.split(' ');

// ---------------------------------------------------------------------------
// Relief
// ---------------------------------------------------------------------------
const tiles = new Map();
/** 24 téléchargements à la fois, trois essais. */
let busy = 0;
const queue = [];
async function polite(url) {
  if (busy >= 24) await new Promise((ok) => queue.push(ok));
  busy++;
  try {
    for (let i = 0; ; i++) {
      try {
        return await get(url);
      } catch (e) {
        if (i === 2) throw e;
        await new Promise((ok) => setTimeout(ok, 500 * (i + 1)));
      }
    }
  } finally {
    busy--;
    queue.shift()?.();
  }
}
function png(buf) {
  const idat = [];
  let [w, h, bpp] = [0, 0, 3];
  for (let i = 8; i < buf.length;) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString('latin1', i + 4, i + 8);
    if (type === 'IHDR') [w, h, bpp] = [buf.readUInt32BE(i + 8), buf.readUInt32BE(i + 12), buf[i + 17] === 6 ? 4 : 3];
    if (type === 'IDAT') idat.push(buf.subarray(i + 8, i + 8 + len));
    i += len + 12;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const out = Buffer.alloc(w * h * bpp);
  const row = w * bpp;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const a = x >= bpp ? out[y * row + x - bpp] : 0;
      const b = y ? out[(y - 1) * row + x] : 0;
      const c = x >= bpp && y ? out[(y - 1) * row + x - bpp] : 0;
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      out[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
    }
  }
  return (px, py) => { const o = (py * w + px) * bpp; return out[o] * 256 + out[o + 1] + out[o + 2] / 256 - 32768; };
}
async function tile(z, x, y) {
  const file = join(dir, 'tiles', `${z}-${x}-${y}.png`);
  if (!existsSync(file)) writeFileSync(file, await polite(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`));
  return png(readFileSync(file));
}
const loadTile = (z, x, y) => { const k = `${z}/${x}/${y}`; if (!tiles.has(k)) tiles.set(k, tile(z, x, y)); return tiles.get(k); };
const inside = ([x, y], ring) => {
  let ok = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) ok = !ok;
  return ok;
};
const polys = (id) => byId.get(id).flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));
async function reliefOf(id) {
  const boxes = polys(id).map((p) => ({ p, b: [Math.min(...p[0].map((q) => q[0])), Math.min(...p[0].map((q) => q[1])), Math.max(...p[0].map((q) => q[0])), Math.max(...p[0].map((q) => q[1]))] }));
  const area = sum(boxes.map(({ b }) => (b[2] - b[0]) * (b[3] - b[1])));
  const step = Math.sqrt(area / 500);
  const z = step > 0.8 ? 4 : step > 0.25 ? 5 : step > 0.06 ? 7 : 9;
  const pts = [];
  for (const { p, b } of boxes) for (let x = b[0] + step / 2; x < b[2]; x += step) for (let y = b[1] + step / 2; y < b[3]; y += step) if (inside([x, y], p[0]) && !p.slice(1).some((h) => inside([x, y], h))) pts.push([x, y]);
  if (pts.length < 5) pts.push(...boxes.flatMap(({ p }) => p[0].slice(0, 40)));
  const n = 2 ** z;
  const alt = await Promise.all(pts.map(async ([lon, lat]) => {
    const fx = ((lon + 180) / 360) * n;
    const fy = ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * n;
    const [tx, ty] = [Math.min(n - 1, Math.floor(fx)), Math.min(n - 1, Math.max(0, Math.floor(fy)))];
    return Math.max(0, (await loadTile(z, tx, ty))(Math.min(255, Math.floor((fx - tx) * 256)), Math.min(255, Math.max(0, Math.floor((fy - ty) * 256)))));
  }));
  const mean = sum(alt) / alt.length;
  const sd = Math.sqrt(sum(alt.map((a) => (a - mean) ** 2)) / alt.length);
  return sd >= 300 || alt.filter((a) => a > 1000).length * 2 >= alt.length ? 'mountain' : sd >= 100 ? 'hill' : 'plain';
}

// ---------------------------------------------------------------------------
// Traversées : îles, détroits et océans
// ---------------------------------------------------------------------------
const isOld = (id) => /^(ES|FR|AD)-/.test(id);
const hops = (from, max = 99) => {
  const d = new Map([[from, 0]]);
  for (const q = [from]; q.length > 0;) {
    const a = q.shift();
    if (d.get(a) >= max) continue;
    for (const b of near.get(a)) if (!d.has(b)) { d.set(b, d.get(a) + 1); q.push(b); }
  }
  return d;
};
const comp = new Map();
for (const id of ids) if (!comp.has(id)) for (const x of hops(id).keys()) comp.set(x, id);
const mainland = comp.get('ES-28');
const pairs = [];
for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
  const [a, b] = [ids[i], ids[j]];
  if ((isOld(a) && isOld(b)) || near.get(a).has(b) || shore.get(a).length === 0 || shore.get(b).length === 0) continue;
  // Écarte vite les paires trop éloignées
  const [p, q] = [shore.get(a)[0], shore.get(b)[0]];
  pairs.push({ a, b, rough: (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 });
}
const dist = new Map();
const d = (p) => { const k = p.a + p.b; if (!dist.has(k)) dist.set(k, km(p.a, p.b)); return dist.get(k); };
const chosen = new Map();
const pick = (p) => chosen.set(`${p.a}|${p.b}`, { ports: [p.a, p.b], km: d(p) });
// 1. Chaque île (ou groupe d'îles relié par la terre) : ses deux côtes les plus proches
const isles = [...new Set(comp.values())];
const across = pairs.filter((p) => comp.get(p.a) !== comp.get(p.b));
for (const c of isles) {
  const mine = across.filter((p) => comp.get(p.a) === c || comp.get(p.b) === c).sort((x, y) => x.rough - y.rough).slice(0, c === mainland ? 0 : 1500).sort((x, y) => d(x) - d(y));
  const seen = new Set();
  for (const p of mine) {
    const other = comp.get(p.a) === c ? p.b : p.a;
    if (seen.size >= 2) break;
    if (seen.has(other)) continue;
    seen.add(other);
    pick(p);
  }
}
// 2. Détroits : moins de 200 km par la mer, mais au moins 5 frontières par la terre ; le plus court par paire de pays
const straits = new Map();
for (const p of pairs) {
  if (comp.get(p.a) !== comp.get(p.b) || country(p.a) === country(p.b) || p.rough > 0.09) continue;
  const h = hops(p.a, 5).get(p.b);
  if (h !== undefined && h < 5) continue;
  if (d(p) > 200) continue;
  const k = [country(p.a), country(p.b)].sort().join();
  if (!straits.has(k) || d(p) < d(straits.get(k))) straits.set(k, p);
}
for (const p of straits.values()) pick(p);
// 3. Océans : la plus courte traversée entre deux parties du monde
for (const [za, zb] of [['af', 'sa'], ['we', 'na'], ['as', 'oc'], ['oc', 'sa'], ['as', 'na']]) {
  const best = pairs.filter((p) => [zone[country(p.a)], zone[country(p.b)]].sort().join() === [za, zb].sort().join()).sort((x, y) => x.rough - y.rough).slice(0, 400).sort((x, y) => d(x) - d(y))[0];
  pick(best);
}
const shipsFor = (n) => (n < 150 ? 1 : n < 600 ? 2 : n < 2000 ? 3 : 4);
const routes = [...chosen.values()].sort((x, y) => x.km - y.km);

// ---------------------------------------------------------------------------
// Écriture
// ---------------------------------------------------------------------------
const fresh = ids.filter((id) => !isOld(id));
const missing = fresh.filter((id) => !nameOf(id) || !pop[id] || !zone[country(id)]);
if (missing.length > 0) throw new Error(`Incomplet : ${missing.map((id) => `${id} ${nameOf(id)} ${pop[id]} ${zone[country(id)]}`).join(' ; ')}`);
const t0 = performance.now();
const reliefs = new Map(await Promise.all(fresh.map(async (id) => [id, await reliefOf(id)])));
console.log(`relief : ${Math.round((performance.now() - t0) / 1000)} s`);
const q = (s) => `'${s}'`;
const order = Object.keys(ZONES);
fresh.sort((a, b) => order.indexOf(zone[country(a)]) - order.indexOf(zone[country(b)]) || (a < b ? -1 : 1));
const rows = fresh.map((id) => {
  const name = nameOf(id);
  const cap = CAPITAL.includes(id) || !SPLIT.includes(country(id));
  return `  [${q(id)}, ${q(name)}, ${q(theOf(id, name))}, ${pop[id]}, ${q(reliefs.get(id)[0])}, ${cap ? 1 : 0}, ${q([...near.get(id)].sort().join(' '))}],`;
});
const labels = SPLIT.map((c) => `  ${c}: ${q(COUNTRY_NAMES[c] ?? ne0[c].replace(/'/g, '’'))},`);
const head = `/**
 * Territoires de l'Europe et du monde [GDD §5.25, V9.3]. **Fichier généré** par scripts/build-world-territories.mjs :
 * ne pas éditer ; les sources (ONU, Eurostat, instituts nationaux, Natural Earth) sont citées en tête du script.
 */
export type ZoneId = ${order.map(q).join(' | ')};
/** Partie du monde de chaque pays (codes ISO 3166-1 ; XK Kosovo ; XA, XP, XM, XI : petites îles regroupées). */
export const ZONE_COUNTRIES: Record<ZoneId, string> = {
${order.map((z) => `  ${z}: ${q(ZONES[z])},`).join('\n')}
};
/** Pays découpés en plusieurs territoires. */
export const SPLIT_COUNTRIES: Readonly<Record<string, string>> = {
${labels.join('\n')}
};
/** Code, nom, nom avec article, population, relief (p plaine, h collines, m montagne), capitale, voisins par la terre. */
export type WorldRow = readonly [string, string, string, number, 'p' | 'h' | 'm', 0 | 1, string];
export const WORLD_ROWS: readonly WorldRow[] = [
`;
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'engine', 'worldTerritories.ts'), `${head}${rows.join('\n')}\n];
/** Traversées : deux côtes et le nombre de bateaux (1 jusqu'à 150 km, 2 jusqu'à 600, 3 jusqu'à 2 000, 4 au-delà). */
export const WORLD_SEA_ROUTES: readonly (readonly [string, string, number])[] = [
${routes.map((r) => `  [${q(r.ports[0])}, ${q(r.ports[1])}, ${shipsFor(r.km)}], // ${r.km} km`).join('\n')}
];
`);
console.log(`${fresh.length} territoires, ${routes.length} traversées, population ajoutée ${sum(fresh.map((id) => pop[id])).toLocaleString('fr-FR')}`);
