#!/usr/bin/env node
/**
 * Contours de la carte des conquêtes [GDD §5.25, V9.2] → src/app/map/contours.json (chargé seulement à
 * l'ouverture de la carte). À relancer seulement si le découpage change.
 *
 * Sources, toutes à licence libre :
 * - Espagne (communes, regroupées par province, et par comarque pour Lleida) : © Instituto Geográfico
 *   Nacional, CC BY 4.0, paquet npm es-atlas 0.6.0 ; appartenance des communes : Idescat, API EMEX.
 * - France (départements) : IGN Admin Express / Etalab, Licence Ouverte 2.0, contours administratifs 100 m.
 * - Andorre (paroisses) et pays voisins en fond : Natural Earth, domaine public.
 *
 * Outils non installés par défaut (inutiles au jeu) :
 *   npm install --no-save topojson-client topojson-server topojson-simplify d3-geo
 * Usage : node scripts/build-conquest-map.mjs <dossier des sources téléchargées>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = resolve(process.argv[2] ?? 'contours-src');
mkdirSync(dir, { recursive: true });
// Les outils peuvent être installés dans le projet ou dans le dossier des sources
const require = createRequire(existsSync(join(dir, 'node_modules')) ? join(dir, 'x.js') : import.meta.url);
const tc = require('topojson-client');
const ts = require('topojson-server');
const tz = require('topojson-simplify');
const { geoMercator, geoPath } = require('d3-geo');

const SOURCES = {
  'esmun.json': 'https://unpkg.com/es-atlas@0.6.0/es/municipalities.json',
  'idescat.json': 'https://api.idescat.cat/emex/v1/nodes.json?tipus=com,mun&lang=ca',
  'frdep.json': 'https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/latest/geojson/departements-100m.geojson',
  'ne10.json': 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson',
  'ne0.json': 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson',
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
/** `fine` : seuil plus petit pour les petits territoires (comarques, petite couronne de Paris). */
function add(topology, weight, minArea, fine = null) {
  for (const [w, keep] of fine ? [[weight, (id) => !fine.match.test(id)], [fine.weight, (id) => fine.match.test(id)]] : [[weight, () => true]]) {
    const t = tz.simplify(tz.presimplify(structuredClone(topology)), w);
    for (const g of t.objects.d.geometries) {
      if (!keep(g.id)) continue;
      const geo = tc.feature(t, g).geometry;
      const rings = (geo.type === 'Polygon' ? [geo.coordinates] : geo.coordinates).flatMap((poly) => poly.slice(0, 1).concat(poly.slice(1).filter((r) => Math.abs(area(r.map(px))) > minArea * 3)));
      const pts = rings.map((r) => r.map(px)).map((r) => r.filter((p, i) => i === 0 || p[0] !== r[i - 1][0] || p[1] !== r[i - 1][1]));
      pts.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
      const kept = pts.filter((r, i) => r.length > 3 && (i === 0 || Math.abs(area(r)) > minArea));
      const xs = kept.flat().map((p) => p[0]);
      const ys = kept.flat().map((p) => p[1]);
      areas[g.id] = { d: kept.map(path).join(''), c: centroid(kept[0]), b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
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

// Pays voisins en fond, coupés au cadre de la carte (que l'écran ne quitte jamais)
const FRAME = [-3000, -3000, 36000, 34000];
const projection = geoMercator().scale(K).translate([20000, TOP]).clipExtent([FRAME.slice(0, 2), FRAME.slice(2)]).precision(0);
const draw = geoPath(projection).digits(0);
const lands = read('ne0.json').features.filter((f) => !['ESP', 'FRA', 'AND'].includes(f.properties.ADM0_A3)).map((f) => (draw(f) ?? '').replace(/NaN/g, '0')).filter((d) => d.length > 20).join('');

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'app', 'map', 'contours.json');
const sorted = Object.fromEntries(Object.entries(areas).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(out, `${JSON.stringify({ frame: FRAME, lands, areas: sorted })}\n`);
const size = (o) => Math.round(JSON.stringify(o).length / 1024);
console.log(`${Object.keys(areas).length} territoires, ${size(areas)} Ko ; fond ${size(lands)} Ko → ${out}`);
