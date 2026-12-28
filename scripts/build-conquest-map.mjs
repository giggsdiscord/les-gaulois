#!/usr/bin/env node
/**
 * Contours de la carte des conquêtes [GDD §5.25, V9.2 et V9.3] → src/app/map/contours.json (chargé seulement à
 * l'ouverture de la carte). À relancer seulement si le découpage change.
 *
 * Sources, toutes à licence libre :
 * - Espagne (communes, regroupées par province, et par comarque pour Lleida) : © Instituto Geográfico
 *   Nacional, CC BY 4.0, paquet npm es-atlas 0.6.0 ; appartenance des communes : Idescat, API EMEX.
 * - France (départements) : IGN Admin Express / Etalab, Licence Ouverte 2.0, contours administratifs 100 m.
 * - Andorre (paroisses), Europe et monde (V9.3, regroupés par world-groups.mjs) : Natural Earth, domaine public.
 *
 * Outils non installés par défaut (inutiles au jeu) :
 *   npm install --no-save topojson-client topojson-server topojson-simplify
 * Usage : node scripts/build-conquest-map.mjs <dossier des sources téléchargées>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { territoryOf } from './world-groups.mjs';

const dir = resolve(process.argv[2] ?? 'contours-src');
mkdirSync(dir, { recursive: true });
// Les outils peuvent être installés dans le projet ou dans le dossier des sources
const require = createRequire(existsSync(join(dir, 'node_modules')) ? join(dir, 'x.js') : import.meta.url);
const tc = require('topojson-client');
const ts = require('topojson-server');
const tz = require('topojson-simplify');

const SOURCES = {
  'esmun.json': 'https://unpkg.com/es-atlas@0.6.0/es/municipalities.json',
  'idescat.json': 'https://api.idescat.cat/emex/v1/nodes.json?tipus=com,mun&lang=ca',
  'frdep.json': 'https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/latest/geojson/departements-100m.geojson',
  'ne10.json': 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson',
  'wpp.csv.gz': 'https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz',
};
await Promise.all(Object.entries(SOURCES).map(async ([name, url]) => {
  if (existsSync(join(dir, name))) return;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${name} : ${r.status}`);
  writeFileSync(join(dir, name), Buffer.from(await r.arrayBuffer()));
}));
const read = (name) => JSON.parse(readFileSync(join(dir, name), 'utf8'));

/** Projection de Mercator : 1 000 unités par degré de longitude, origine à 20° O et 52° N. */
const K = 1000 * (180 / Math.PI);
const my = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * K;
const TOP = my(52);
const px = ([lon, lat]) => [Math.round((lon + 20) * 1000), Math.round(TOP - my(lat))];

// ---------------------------------------------------------------------------
// Espagne : fusion des communes, frontières communes conservées par la simplification
// ---------------------------------------------------------------------------
const esmun = read('esmun.json');
const comarca = new Map();
for (const c of [read('idescat.json').fitxes.v].flat(2)) {
  for (const m of [c.v ?? []].flat()) if (m.scheme === 'mun') comarca.set(m.id.slice(0, 5), String(c.id).padStart(2, '0'));
}
const groups = new Map();
for (const g of esmun.objects.municipalities.geometries) {
  const p = g.id.slice(0, 2);
  if (Number(p) > 52) continue; // territoires communs (53) et Gibraltar (54)
  let id = `ES-${p}`;
  if (p === '25') {
    const c = comarca.get(g.id);
    if (!c) throw new Error(`Comarque inconnue : ${g.id} ${g.properties?.name}`);
    id = `ES-25-${c}`;
  }
  groups.set(id, [...(groups.get(id) ?? []), g]);
}
const spain = ts.topology({ d: { type: 'FeatureCollection', features: [...groups].map(([id, gs]) => ({ type: 'Feature', id, properties: {}, geometry: tc.merge(esmun, gs) })) } });

const france = ts.topology({ d: { type: 'FeatureCollection', features: read('frdep.json').features.filter((f) => f.properties.code.length === 2).map((f) => ({ ...f, id: `FR-${f.properties.code}` })) } });
const ne10 = read('ne10.json').features.filter((f) => f.properties.adm0_a3 === 'AND');
const andorra = ts.topology({ d: { type: 'FeatureCollection', features: ne10.map((f) => ({ type: 'Feature', id: f.properties.iso_3166_2, properties: {}, geometry: f.geometry })) } });

// ---------------------------------------------------------------------------
// Simplification et tracés relatifs
// ---------------------------------------------------------------------------
const areas = {};
const lost = [];
/** `fine` : seuil plus petit pour les petits territoires (comarques, petite couronne de Paris). */
function add(topology, weight, minArea, fine = null, only = () => true) {
  for (const [w, keep] of fine ? [[weight, (id) => !fine.match.test(id)], [fine.weight, (id) => fine.match.test(id)]] : [[weight, () => true]]) {
    const t = tz.simplify(tz.presimplify(structuredClone(topology)), w);
    for (const g of t.objects.d.geometries) {
      if (!keep(g.id) || !only(g.id)) continue;
      const geo = tc.feature(t, g).geometry;
      const rings = (geo.type === 'Polygon' ? [geo.coordinates] : geo.coordinates).flatMap((poly) => poly.slice(0, 1).concat(poly.slice(1).filter((r) => Math.abs(area(r.map(px))) > minArea * 3)));
      const pts = rings.map((r) => r.map(px)).map((r) => r.filter((p, i) => i === 0 || p[0] !== r[i - 1][0] || p[1] !== r[i - 1][1]));
      pts.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
      const kept = pts.filter((r, i) => r.length > 3 && (i === 0 || Math.abs(area(r)) > minArea));
      if (kept.length === 0) {
        lost.push(g.id); // trop petit pour ce seuil : repris plus finement
        continue;
      }
      // Cadre d'un territoire dispersé (Aléoutiennes, Polynésie) : ce qui est à moins de 45° de sa plus grande terre
      const c = centroid(kept[0]);
      const main = kept.filter((r) => Math.abs(r[0][0] - c[0]) < 45000);
      const xs = main.flat().map((p) => p[0]);
      const ys = main.flat().map((p) => p[1]);
      areas[g.id] = { d: kept.map(path).join(''), c, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    }
  }
}
function area(r) {
  let s = 0;
  for (let i = 1; i < r.length; i++) s += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1];
  return s / 2;
}
function centroid(r) {
  let [x, y] = [0, 0];
  for (let i = 1; i < r.length; i++) {
    const k = r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1];
    x += (r[i - 1][0] + r[i][0]) * k;
    y += (r[i - 1][1] + r[i][1]) * k;
  }
  const a = area(r) * 6;
  return [Math.round(x / a), Math.round(y / a)];
}
function path(r) {
  let out = `M${r[0][0]} ${r[0][1]}l`;
  for (let i = 1; i < r.length - 1; i++) out += `${i > 1 ? ' ' : ''}${r[i][0] - r[i - 1][0]} ${r[i][1] - r[i - 1][1]}`;
  return `${out}z`;
}
// Seuils en stéradians ou degrés² (aire du plus petit triangle gardé), selon la topologie
add(spain, 0.0006, 400, { match: /^ES-(25-|5[12])/, weight: 0.00006 });
add(france, 0.0006, 400, { match: /^FR-(75|9[1-5])/, weight: 0.0001 });
add(andorra, 0.000002, 0);

// ---------------------------------------------------------------------------
// Europe et monde (V9.3) : codes ISO à 2 lettres lus dans le fichier de l'ONU
// ---------------------------------------------------------------------------
const iso2 = { XKX: 'XK' };
for (const m of gunzipSync(readFileSync(join(dir, 'wpp.csv.gz'))).toString('utf8').matchAll(/^\d+,\d+,[^,]*,([A-Z]{3}),([A-Z]{2}),/gm)) iso2[m[1]] ??= m[2];
/** Le Pacifique se coupe à 169° O : ce qui est plus à l'ouest est dessiné à droite, à la suite de l'Asie. */
const CUT = -168.6;
const shift = (poly) => (Math.max(...poly[0].map((p) => p[0])) < CUT ? poly.map((r) => r.map(([x, y]) => [x + 360, y])) : poly);
/** Au-delà de 81° N et de 58° S, Mercator étire trop : on aplatit. */
const flat = (poly) => poly.map((r) => r.map(([x, y]) => [x, Math.max(-58, Math.min(81, y))]));
const parts = read('ne10.json').features.filter((f) => f.geometry).map((f) => {
  const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(shift).map(flat);
  return { id: territoryOf(f.properties, iso2), a3: f.properties.adm0_a3, polys };
});
const rest = parts.filter((p) => p.id === null && p.a3 !== 'ATA');
const world = parts.filter((p) => p.id !== null && !/^(ES|FR|AD)-/.test(p.id));
const raw = ts.topology({ d: { type: 'FeatureCollection', features: world.map((p) => ({ type: 'Feature', id: p.id, properties: {}, geometry: { type: 'MultiPolygon', coordinates: p.polys } })) } });
const byId = Map.groupBy(raw.objects.d.geometries, (g) => g.id);
const merged = ts.topology({ d: { type: 'FeatureCollection', features: [...byId].map(([id, gs]) => ({ type: 'Feature', id, properties: {}, geometry: tc.merge(raw, gs) })) } });
const EUROPE = /^(PT|IT|CH|LI|LU|BE|NL|DE|AT|GB|SI)(-|$)/;
const TINY = /^(MC|VA|SM|GI)$/;
const SMALL = /^(CH-|BE-BRU|DE-(HB|HH|BE)|AT-9|LI|LU|MT|SG|BH|GB-E12000007|XA|XI|XM|XP|MV|CV|ST|BN|TT|QA|PS|LB|KW|GM|CY|XK|ME)/;
const kind = (id) => (TINY.test(id) ? 0 : SMALL.test(id) ? 1 : EUROPE.test(id) ? 2 : /^(NO|CA|GL|RU-|US-4|CL|AU|ID)/.test(id) ? 4 : 3);
[[1e-6, 0], [0.0008, 60], [0.003, 4000], [0.05, 80000], [0.12, 250000]].forEach(([w, min], k) => add(merged, w, min, null, (id) => kind(id) === k));
add(merged, 1e-6, 0, null, (id) => !areas[id]);
// Le Vatican tient dans un pixel : un petit losange, pour pouvoir le toucher
for (const { id, polys } of world) if (!areas[id]) {
  const [x, y] = px(polys[0][0][0]);
  areas[id] = { d: `M${x} ${y - 6}l6 6 -6 6 -6 -6z`, c: [x, y], b: [x - 6, y - 6, x + 6, y + 6] };
  console.log(`en losange : ${id}`);
}
if (lost.length > 0) console.log(`repris plus finement : ${[...new Set(lost)].join(' ')}`);

/** Cadre de la carte : le monde, avec de l'océan au-dessus et au-dessous pour voir large sur un téléphone. */
const FRAME = [-150000, -170000, 211000, 216000];
const lands = rest.flatMap((p) => p.polys).map((poly) => poly[0].map(px)).filter((r) => Math.abs(area(r)) > 3000)
  .map((r) => r.filter((_, i) => i % Math.ceil(r.length / 40) === 0)).filter((r) => r.length > 3).map(path).join('');

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'app', 'map', 'contours.json');
const sorted = Object.fromEntries(Object.entries(areas).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(out, `${JSON.stringify({ frame: FRAME, lands, areas: sorted })}\n`);
const size = (o) => Math.round(JSON.stringify(o).length / 1024);
console.log(`${Object.keys(areas).length} territoires, ${size(areas)} Ko ; fond ${size(lands)} Ko → ${out}`);
