/**
 * Carte tactile des conquêtes (V9.2, monde V9.3) [GDD §5.25], plein écran : vrais contours des provinces, comarques,
 * paroisses, départements, régions et pays. Glisser, pincer ou toucher deux fois pour zoomer ; toucher un territoire
 * ouvre sa fiche. Vue « Liste » pour les mêmes territoires. Module chargé seulement à l'ouverture, avec
 * les contours (src/app/map/contours.json, produits par scripts/build-conquest-map.mjs).
 */
import { memo, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SEA_ROUTES, TERRITORIES, zoneOf } from '../engine.ts';
import contours from '../map/contours.json';
import { useBackToClose } from '../lib/backClose.ts';
import { mapStates, type ConquestView, type MapState } from '../lib/conquest.ts';
import { STATE_FILL, STATE_LABEL, clampTo, drawOrder, labelled, viewOn, zoomTo, type Area, type Box } from '../lib/conquestMap.ts';
import { eur } from '../lib/format.ts';
import type { View } from '../lib/mapView.ts';
import { TerritorySheet } from './ConquestParts.tsx';
import { cx } from './ui.tsx';

const AREAS = contours.areas as unknown as Record<string, Area>;
const FRAME = contours.frame as unknown as Box;
const ORDER = drawOrder(AREAS);
const NAMES = new Map(TERRITORIES.map((t) => [t.id, t.name.replace(/ \(.*\)$/, '')]));
/** Les sources de contours se recollent mal autour de l'Andorre : ces territoires débordent un peu dessous. */
const SEAMS = ORDER.filter((id) => /^(ES-25|AD|ES-22|FR-(09|31|65))/.test(id));
/** Le hameau est dans l'Alt Urgell. */
const HOME = AREAS['ES-25-04']!.c;

const CHIP = 'min-h-11 min-w-20 shrink-0 rounded-xl border border-parchment-300 bg-parchment-50 px-2 py-1 text-center leading-tight active:bg-parchment-200';
const ZONE_SHORT: Record<string, string> = { we: 'Europe Ouest', se: 'Europe Sud', ne: 'Europe Nord-Est', me: 'Moyen-Orient', af: 'Afrique', as: 'Asie', na: 'Amér. Nord', sa: 'Amér. Sud', oc: 'Océanie' };
/** Au-delà, la liste devient trop longue : les territoires calmes se voient sur la carte. */
const LIST_MAX = 60;

/** Fond et territoires : redessinés seulement quand un état change, pas à chaque geste. */
const Shapes = memo(function Shapes({ states, selected }: { states: ReadonlyMap<string, MapState>; selected: string | null }) {
  return (
    <>
      <path d={contours.lands} fill="#f4ecdc" stroke="#cdbb95" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {SEAMS.map((id) => (
        <path key={id} d={AREAS[id]!.d} fill="none" stroke={STATE_FILL[states.get(id) ?? 'free']} strokeWidth={70} strokeLinejoin="round" />
      ))}
      {ORDER.map((id) => (
        <path
          key={id} data-sid={id} data-state={states.get(id) ?? 'free'} d={AREAS[id]!.d} fill={STATE_FILL[states.get(id) ?? 'free']}
          stroke="#7a6545" strokeWidth={0.8} strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        />
      ))}
      {selected && AREAS[selected] && <path d={AREAS[selected]!.d} fill="none" stroke="#3b2a1c" strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" pointerEvents="none" />}
    </>
  );
});

function MapButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} className="flex h-11 w-11 items-center justify-center rounded-full bg-parchment-50 text-xl font-bold text-ink shadow-md active:bg-parchment-200">
      {children}
    </button>
  );
}

function List({ view, onPick }: { view: ConquestView; onPick: (id: string) => void }) {
  const row = (id: string, flag: string, name: string, info: string, side: string, alert = false) => (
    <li key={id}>
      <button onClick={() => onPick(id)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-parchment-100">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug text-ink">
            {flag} {name}
          </span>
          <span className={cx('block text-xs', alert ? 'font-semibold text-ember-600' : 'text-ink-soft')}>{info}</span>
        </span>
        <span className="shrink-0 text-sm font-semibold tabular-nums">{side}</span>
        <span className="text-lg text-wood-500" aria-hidden="true">
          ›
        </span>
      </button>
    </li>
  );
  const section = (title: string, items: ReactNode[], total = items.length) =>
    items.length > 0 && (
      <section className="mt-4">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-soft">
          {title} · {total}
        </h3>
        <ul className="divide-y divide-parchment-200 overflow-hidden rounded-2xl border border-parchment-200 bg-parchment-50">{items}</ul>
      </section>
    );
  const c = view.counter;
  return (
    <div className="h-full overflow-y-auto overscroll-contain px-4 pb-6" data-territory-list>
      {section('En guerre', [
        ...(c ? [row(c.def.id, '🛡️', c.def.name, `Attaqué ${c.when}`, `${c.odds.chance} %`, true)] : []),
        ...(view.coalition?.fronts ?? []).map((x) => row(x.def.id, '🛡️', x.def.name, `Coalition ${view.coalition!.when}`, `${x.chance} %`, true)),
        ...view.campaigns.map((k) => row(k.row.def.id, k.row.flag, k.row.def.name, `${k.status === 'vote' ? 'Vote jusqu’à' : 'Bataille'} ${k.when}`, `${k.row.odds.chance} %`)),
      ])}
      {section('Attaquables', view.targets.map((t) => row(t.def.id, t.flag, t.def.name, `${t.best ? 'Conseillé · ' : ''}${eur(t.tribute)} par nuit${t.cost.ships > 0 ? ' · par la mer' : ''}`, `${t.odds.chance} %`)))}
      {section('À nous', [...view.held].sort((a, b) => Number(!!b.revolt) - Number(!!a.revolt) || Number(b.weak || b.cut) - Number(a.weak || a.cut) || Number(b.front) - Number(a.front)).slice(0, LIST_MAX).map((h) =>
        row(h.def.id, h.flag, h.def.name, h.revolt ? `Révolte ${h.revolt}` : h.cut ? 'Coupé du hameau' : h.weak ? 'Garnison trop faible' : h.home ? 'La vallée du hameau' : h.regime ? h.regime.label : h.front ? 'Ligne de front' : 'À l’intérieur', `${eur(h.tribute - h.cost)}`, !!h.revolt || h.weak || h.cut),
      ), view.held.length)}
      {view.held.length > LIST_MAX && <p className="mt-2 text-xs text-ink-soft">Les {view.held.length - LIST_MAX} autres sont calmes : retrouvez-les sur la carte.</p>}
      <p className="mt-4 text-xs text-ink-soft">Touchez un territoire pour voir quoi faire.</p>
    </div>
  );
}

export function ConquestMap({ view, onClose }: { view: ConquestView; onClose: () => void }) {
  useBackToClose(true, onClose);
  const area = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const aspect = size.w > 0 ? size.h / size.w : 1.6;
  const [cam, setCam] = useState<View | null>(null);
  const [mode, setMode] = useState<'map' | 'list'>('map');
  const [selected, setSelected] = useState<string | null>(null);
  const [hint, setHint] = useState(true);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; sid: string | null; startX: number; startY: number; lastTap: number }>({ moved: false, sid: null, startX: 0, startY: 0, lastTap: 0 });
  const states = useMemo(() => mapStates(view), [view]);
  /** Nos terres et ce qui les touche par la terre : une cible par la mer peut être à l'autre bout du monde. */
  const ours = useMemo(() => [...new Set([...view.held.map((h) => h.def.id), ...view.targets.filter((t) => t.cost.ships === 0).map((t) => t.def.id), 'ES-25-04'])].map((id) => AREAS[id]!.b), [view]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(() => setHint(false), 5000);
    return () => {
      ro.disconnect();
      document.body.style.overflow = overflow;
      window.clearTimeout(t);
    };
  }, []);

  // Cadre de départ : nos terres et les cibles ; recalé si l'écran tourne
  useEffect(() => {
    if (size.w > 0) setCam((prev) => (prev ? clampTo(prev, aspect, FRAME) : viewOn(ours, aspect, FRAME)));
  }, [size.w, size.h, aspect, ours]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setCam((v) => (v ? zoomTo(v, e.deltaY < 0 ? 1.25 : 0.8, v.x + ((e.clientX - r.left) * v.w) / r.width, v.y + ((e.clientY - r.top) * v.w) / r.width, r.height / r.width, FRAME) : v));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const ppu = cam && size.w > 0 ? size.w / cam.w : 1;
  const toMap = (x: number, y: number): [number, number] => {
    const r = area.current!.getBoundingClientRect();
    return [cam!.x + (x - r.left) / ppu, cam!.y + (y - r.top) / ppu];
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointeur déjà relâché (ou simulé) : le geste continue sans capture
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) gesture.current = { ...gesture.current, moved: false, sid: (e.target as Element).closest('[data-sid]')?.getAttribute('data-sid') ?? null, startX: e.clientX, startY: e.clientY };
    else gesture.current.moved = true;
    setHint(false);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !cam) return;
    const other = [...pointers.current.entries()].find(([pid]) => pid !== e.pointerId)?.[1];
    if (!other) {
      if (Math.hypot(e.clientX - gesture.current.startX, e.clientY - gesture.current.startY) > 8) gesture.current.moved = true;
      if (gesture.current.moved) setCam((v) => (v ? clampTo({ x: v.x - (e.clientX - prev.x) / ppu, y: v.y - (e.clientY - prev.y) / ppu, w: v.w }, aspect, FRAME) : v));
    } else {
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const [mx, my] = toMap((e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
      if (before > 0) setCam((v) => (v ? zoomTo(v, Math.hypot(e.clientX - other.x, e.clientY - other.y) / before, mx, my, aspect, FRAME) : v));
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const single = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (!single || gesture.current.moved || !cam) return;
    const at = Date.now();
    const { sid } = gesture.current;
    if (!sid && at - gesture.current.lastTap < 300) {
      const [px, py] = toMap(e.clientX, e.clientY);
      setCam(zoomTo(cam, 2, px, py, aspect, FRAME));
      gesture.current.lastTap = 0;
      return;
    }
    gesture.current.lastTap = at;
    if (sid) setSelected(sid);
  };

  const zoom = (f: number) => setCam((v) => (v ? zoomTo(v, f, v.x + v.w / 2, v.y + (v.w * aspect) / 2, aspect, FRAME) : v));
  const show = (ids: string[]) => {
    setMode('map');
    setCam(viewOn(ids.map((id) => AREAS[id]!.b), aspect, FRAME));
  };
  // Vue d'un pays : la partie continentale, sans les îles lointaines
  const country = (id: string) => show(TERRITORIES.filter((t) => (id === 'LLEIDA' ? t.id.startsWith('ES-25-') : t.country === id) && !['ES-35', 'ES-38', 'ES-51', 'ES-52'].includes(t.id)).map((t) => t.id));

  /** Vue d'une partie du monde, sans les îles perdues au milieu de l'océan. */
  const zone = (id: string) => show(TERRITORIES.filter((t) => zoneOf(t.country) === id && !['PT-20', 'PT-30', 'XP', 'XM', 'XI'].includes(t.id)).map((t) => t.id));

  const best = view.targets.find((t) => t.best && !view.locked);
  const pins: { id: string; icon: string; at: [number, number]; pulse?: boolean }[] = [
    { id: 'ES-25-04', icon: '🏡', at: HOME },
    ...view.held.filter((h) => h.revolt).map((h) => ({ id: h.def.id, icon: '🔥', at: AREAS[h.def.id]!.c, pulse: true })),
    ...(best ? [{ id: best.def.id, icon: '🎯', at: AREAS[best.def.id]!.c }] : []),
    ...view.campaigns.map((k) => ({ id: k.row.def.id, icon: k.status === 'vote' ? '🗳️' : '⚔️', at: AREAS[k.row.def.id]!.c, pulse: true })),
    ...(view.counter ? [{ id: view.counter.def.id, icon: '🛡️', at: AREAS[view.counter.def.id]!.c, pulse: true }] : []),
    ...(view.coalition?.fronts ?? []).map((x) => ({ id: x.def.id, icon: '🛡️', at: AREAS[x.def.id]!.c, pulse: true })),
  ];
  // L'Alt Urgell encore à prendre : la maison se décale pour laisser voir la cible
  const homeShift = pins.some((p, i) => i > 0 && p.id === 'ES-25-04') ? 26 : 0;
  const held = new Set(view.held.map((h) => h.def.id));
  const routes = SEA_ROUTES.filter((r) => held.has(r.ports[0]) !== held.has(r.ports[1])
    // Une traversée du Pacifique barrerait toute la carte
    && Math.abs(AREAS[r.ports[0]]!.c[0] - AREAS[r.ports[1]]!.c[0]) < 180_000);
  const labels = cam ? labelled(AREAS, NAMES, cam, aspect, ppu) : [];

  return createPortal(
    <div className="parchment fixed inset-0 z-40 flex flex-col bg-parchment-100" role="dialog" aria-modal="true" aria-label="Carte des conquêtes">
      <div className="wood-bar safe-top shrink-0 text-parchment-50 shadow-md">
        <div className="flex items-center gap-2 px-2 py-2">
          <button onClick={onClose} className="flex h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold active:bg-wood-700" aria-label="Fermer la carte">
            ‹ Retour
          </button>
          <h2 className="min-w-0 flex-1 truncate text-center font-serif text-lg">Conquêtes</h2>
          <button onClick={() => setMode(mode === 'map' ? 'list' : 'map')} className="flex h-11 items-center rounded-full bg-wood-700 px-3 text-sm font-semibold active:bg-wood-800">
            {mode === 'map' ? '☰ Liste' : '🗺️ Carte'}
          </button>
        </div>
      </div>
      <div className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto px-2 py-2" aria-label="Progression par pays et par partie du monde">
        {view.progress.map((p) => (
          <button key={p.id} onClick={() => country(p.id)} className={CHIP} data-country={p.id}>
            <span className="block truncate text-xs font-semibold text-ink">
              {p.flag} {p.id === 'LLEIDA' ? 'Lleida' : p.name}
            </span>
            <span className="block text-[11px] tabular-nums text-ink-soft">
              {p.fallen ? '✓ ' : ''}
              {p.held} / {p.total}
            </span>
          </button>
        ))}
        {view.world.zones.slice(1).map((z) => (
          <button key={z.id} onClick={() => zone(z.id)} className={CHIP} data-zone={z.id}>
            <span className="block text-xs font-semibold text-ink">{ZONE_SHORT[z.id]}</span>
            <span className="block text-[11px] tabular-nums text-ink-soft">
              {z.held === z.total ? '✓ ' : ''}
              {z.held} / {z.total}
            </span>
          </button>
        ))}
      </div>
      <p className="shrink-0 px-3 pb-2 text-sm font-semibold leading-snug text-ink">👉 {view.tip}</p>
      <div className="relative min-h-0 flex-1">
        {mode === 'list' && (
          <div className="absolute inset-0 z-10 bg-parchment-100">
            <List view={view} onPick={setSelected} />
          </div>
        )}
        <div ref={area} className="absolute inset-0 touch-none overflow-hidden bg-river-100" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={(e) => pointers.current.delete(e.pointerId)}>
          {cam && (
            <svg viewBox={`${cam.x} ${cam.y} ${cam.w} ${cam.w * aspect}`} className="h-full w-full select-none" role="img" aria-label="Carte du monde à conquérir">
              <Shapes states={states} selected={selected} />
              {routes.map((r) => {
                const [a, b] = r.ports.map((id) => AREAS[id]!.c) as [[number, number], [number, number]];
                return <line key={r.ports.join()} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#2f6f8f" strokeWidth={1.5} strokeDasharray="5 5" vectorEffect="non-scaling-stroke" pointerEvents="none" />;
              })}
              {labels.map((id) => (
                <text key={id} transform={`translate(${AREAS[id]!.c[0]} ${AREAS[id]!.c[1]}) scale(${1 / ppu})`} y={pins.some((p) => p.id === id) ? 26 : 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="#2b1e13" stroke="#fbf7ef" strokeWidth={2.5} paintOrder="stroke" pointerEvents="none">
                  {NAMES.get(id)}
                </text>
              ))}
              {pins.map((p, i) => (
                <g key={`${p.icon}${p.id}`} data-sid={p.id} transform={`translate(${p.at[0]} ${p.at[1]}) scale(${1 / ppu}) translate(${i === 0 ? -homeShift : 0} 0)`}>
                  <circle r={18} fill="transparent" />
                  {p.pulse && <circle r={16} fill="none" stroke="#b3452c" strokeWidth={2} className="map-pulse" />}
                  <circle r={12} fill="#fbf7ef" stroke="#3b2a1c" strokeWidth={1.5} />
                  <text textAnchor="middle" y={5} fontSize={14}>
                    {p.icon}
                  </text>
                </g>
              ))}
            </svg>
          )}
          <ul className="pointer-events-none absolute left-2 top-2 space-y-1 rounded-xl bg-parchment-50/90 px-2.5 py-2 text-xs text-ink shadow-sm" aria-label="Légende">
            {(['held', 'target', 'war', 'free'] as const).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm border border-wood-700/50" style={{ background: STATE_FILL[s] }} aria-hidden="true" />
                {STATE_LABEL[s]}
              </li>
            ))}
          </ul>
          <div className="absolute bottom-8 right-3 flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
            <MapButton label="Zoomer" onClick={() => zoom(1.7)}>
              +
            </MapButton>
            <MapButton label="Dézoomer" onClick={() => zoom(1 / 1.7)}>
              −
            </MapButton>
            <MapButton label="Revenir à nos terres" onClick={() => setCam(viewOn(ours, aspect, FRAME))}>
              ⌖
            </MapButton>
          </div>
          {hint && (
            <div className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center px-16">
              <span className="rounded-2xl bg-wood-900/80 px-4 py-2 text-center text-sm text-parchment-50 shadow-lg">Touchez un territoire · glissez pour bouger · pincez pour zoomer</span>
            </div>
          )}
          <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-parchment-50/80 px-2 py-0.5 text-center text-[10px] leading-tight text-ink-soft">Contours simplifiés : © IGN España (CC BY 4.0) · IGN/Etalab (Licence Ouverte 2.0) · Natural Earth</p>
        </div>
      </div>
      <TerritorySheet id={selected} view={view} onClose={() => setSelected(null)} />
    </div>,
    document.body,
  );
}
