/**
 * Retours visuels après une action (V6.3) : pastilles « +12 🍅 · −1 ⚡ » qui montent au-dessus de la
 * barre du bas, et une courte vibration si le téléphone le permet. Tout est coupé par
 * « réduire les animations » (prefers-reduced-motion) : les pastilles restent alors immobiles.
 */
import { useEffect, useRef, useState } from 'react';
import { domainOf, granaryUsed } from '../engine.ts';
import { gainsBetween, vibrationFor, type GainChip } from '../lib/gains.ts';
import { PERFORMED_EVENT, useData } from '../state/GameContext.tsx';
import { cx } from './ui.tsx';

const SHOW_MS = 2600;

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function GainBurst() {
  const data = useData();
  const latest = useRef(data);
  latest.current = data;
  const before = useRef<typeof data | null>(null);
  const [burst, setBurst] = useState<{ id: number; chips: GainChip[] } | null>(null);

  useEffect(() => {
    const arm = () => {
      before.current = latest.current;
    };
    window.addEventListener(PERFORMED_EVENT, arm);
    return () => window.removeEventListener(PERFORMED_EVENT, arm);
  }, []);

  useEffect(() => {
    const prev = before.current;
    if (!prev || prev === data) return;
    before.current = null;
    const snap = (d: typeof data) => ({ village: d.village, energy: d.me.action_points, wealth: d.me.private_wealth_eur, granary: granaryUsed(domainOf(d.village, d.me.id)) });
    const chips = gainsBetween(snap(prev), snap(data));
    if (chips.length === 0) return;
    const ms = vibrationFor(chips, reducedMotion());
    if (ms && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
    const id = Date.now();
    setBurst({ id, chips });
    const t = window.setTimeout(() => setBurst((b) => (b?.id === id ? null : b)), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [data]);

  if (!burst) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4" aria-live="polite" data-testid="gain-burst">
      <div key={burst.id} className="gain-pop flex flex-wrap justify-center gap-1.5">
        {burst.chips.map((c) => (
          <span key={c.key} className={cx('rounded-full px-3 py-1 text-sm font-bold shadow-md', c.positive ? 'bg-moss-600 text-white' : 'bg-parchment-50 text-ink border border-parchment-300')}>
            {c.text}
          </span>
        ))}
      </div>
    </div>
  );
}
