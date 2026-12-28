/** Carte des conquêtes (V9.2) : contours complets, cadrage, états, garnisons et défense dans l'interface. */
import { describe, expect, it } from 'vitest';
import contours from '../../src/app/map/contours.json';
import { TERRITORIES } from '../../src/app/engine.ts';
import { MIN_W, clampTo, drawOrder, labelled, viewOn, zoomTo, type Area, type Box } from '../../src/app/lib/conquestMap.ts';

const AREAS = contours.areas as unknown as Record<string, Area>;
const FRAME = contours.frame as unknown as Box;

describe('Carte des conquêtes', () => {
  it('un contour pour chaque territoire, et rien de plus', () => {
    expect(Object.keys(AREAS).sort()).toEqual(TERRITORIES.map((t) => t.id).sort());
    for (const [id, { d, c, b }] of Object.entries(AREAS)) {
      expect(d, id).toMatch(/^M-?\d+ -?\d+l[-\d zMl]+$/);
      expect(b[0] >= FRAME[0] && b[1] >= FRAME[1] && b[2] <= FRAME[2] && b[3] <= FRAME[3], id).toBe(true);
      expect(c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3], id).toBe(true);
    }
  });

  it('géographie plausible : Paris au nord de Madrid, l’Alt Urgell collé à l’Andorre', () => {
    expect(AREAS['FR-75']!.c[1]).toBeLessThan(AREAS['ES-28']!.c[1]);
    expect(Math.hypot(AREAS['ES-25-04']!.c[0] - AREAS['AD-06']!.c[0], AREAS['ES-25-04']!.c[1] - AREAS['AD-06']!.c[1])).toBeLessThan(600);
  });

  it('cadrage : jamais hors de la carte, zoom borné, autour du doigt', () => {
    for (const aspect of [0.6, 1.6, 2.1]) {
      for (const v of [clampTo({ x: -9e9, y: 9e9, w: 9e9 }, aspect, FRAME), viewOn([], aspect, FRAME), viewOn(Object.values(AREAS).map((a) => a.b), aspect, FRAME)]) {
        expect(v.x).toBeGreaterThanOrEqual(FRAME[0]);
        expect(v.y).toBeGreaterThanOrEqual(FRAME[1]);
        expect(v.x + v.w).toBeLessThanOrEqual(FRAME[2] + 0.001);
        expect(v.y + v.w * aspect).toBeLessThanOrEqual(FRAME[3] + 0.001);
      }
    }
    const v = { x: 20000, y: 12000, w: 4000 };
    const z = zoomTo(v, 2, 21000, 13000, 1.6, FRAME);
    expect(z).toEqual({ x: 20500, y: 12500, w: 2000 });
    expect(zoomTo(v, 1e6, 21000, 13000, 1.6, FRAME).w).toBe(MIN_W);
  });

  it('petits territoires dessinés en dernier ; noms seulement s’ils tiennent', () => {
    const order = drawOrder(AREAS);
    expect(order.indexOf('FR-75')).toBeGreaterThan(order.indexOf('FR-77'));
    const names = new Map(TERRITORIES.map((t) => [t.id, t.name]));
    const wide = { x: 9000, y: 0, w: 20000 };
    expect(labelled(AREAS, names, wide, 1.6, 375 / wide.w)).not.toContain('FR-75');
    const near = viewOn([AREAS['FR-75']!.b], 1.6, FRAME);
    expect(labelled(AREAS, names, near, 1.6, 375 / near.w)).toContain('FR-75');
  });
});
