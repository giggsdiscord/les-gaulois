/**
 * Carte des conquêtes (V9.2) — logique pure, sans DOM : cadrage borné à la carte du monde, zoom,
 * territoire touché (les plus petits d'abord), nom à afficher. Testé dans tests/app/conquestMap.test.ts.
 */
import type { View } from './mapView.ts';
import type { MapState } from './conquest.ts';

/** Contour d'un territoire : tracé SVG, centre et cadre [x min, y min, x max, y max]. */
export interface Area {
  d: string;
  c: [number, number];
  b: [number, number, number, number];
}

export type Box = readonly [number, number, number, number];

/** Zoom maximal : une paroisse d'Andorre, Monaco ou le Vatican tiennent sous le pouce. */
export const MIN_W = 120;

/** Cadre le plus large possible sans sortir de la carte. */
const maxW = (aspect: number, [x0, y0, x1, y1]: Box) => Math.min(x1 - x0, (y1 - y0) / aspect);

/** Borne le cadre : il ne sort jamais de la carte dessinée. */
export function clampTo(v: View, aspect: number, frame: Box): View {
  const w = Math.max(MIN_W, Math.min(maxW(aspect, frame), v.w));
  return { x: Math.max(frame[0], Math.min(frame[2] - w, v.x)), y: Math.max(frame[1], Math.min(frame[3] - w * aspect, v.y)), w };
}

/** Zoom de facteur `factor` (> 1 : rapproche) autour du point (px, py). */
export function zoomTo(v: View, factor: number, px: number, py: number, aspect: number, frame: Box): View {
  const w = Math.max(MIN_W, Math.min(maxW(aspect, frame), v.w / factor));
  const ratio = w / v.w;
  return clampTo({ x: px - (px - v.x) * ratio, y: py - (py - v.y) * ratio, w }, aspect, frame);
}

/** Cadre qui montre tous ces territoires, avec un peu de marge. */
export function viewOn(boxes: readonly Box[], aspect: number, frame: Box): View {
  if (boxes.length === 0) return clampTo({ x: frame[0], y: frame[1], w: Infinity }, aspect, frame);
  const x0 = Math.min(...boxes.map((b) => b[0]));
  const y0 = Math.min(...boxes.map((b) => b[1]));
  const x1 = Math.max(...boxes.map((b) => b[2]));
  const y1 = Math.max(...boxes.map((b) => b[3]));
  const w = Math.min(maxW(aspect, frame), Math.max((x1 - x0) * 1.2, ((y1 - y0) * 1.2) / aspect, MIN_W));
  return clampTo({ x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - (w * aspect) / 2, w }, aspect, frame);
}

/** Ordre de dessin : du plus grand au plus petit, pour que les petits restent touchables. */
export function drawOrder(areas: Readonly<Record<string, Area>>): string[] {
  const size = (b: Box) => (b[2] - b[0]) * (b[3] - b[1]);
  return Object.keys(areas).sort((a, b) => size(areas[b]!.b) - size(areas[a]!.b));
}

/** Largeur approximative d'un nom, en pixels, à la taille 11. */
const textPx = (name: string) => name.length * 6;

/** Territoires dont le nom tient dans leur contour à ce zoom et qui sont à l'écran. */
export function labelled(areas: Readonly<Record<string, Area>>, names: ReadonlyMap<string, string>, view: View, aspect: number, ppu: number): string[] {
  return Object.keys(areas).filter((id) => {
    const { b, c } = areas[id]!;
    return textPx(names.get(id) ?? '') < (b[2] - b[0]) * ppu && (b[3] - b[1]) * ppu > 24 && c[0] > view.x && c[0] < view.x + view.w && c[1] > view.y && c[1] < view.y + view.w * aspect;
  });
}

export const STATE_FILL: Record<MapState, string> = { free: '#e9dcc0', target: '#e3b341', war: '#c2452d', held: '#5f8238' };
export const STATE_LABEL: Record<MapState, string> = { free: 'Libre', target: 'Attaquable', war: 'En guerre', held: 'À nous' };
