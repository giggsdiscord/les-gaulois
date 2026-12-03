/**
 * Gestion automatique (V6.4) : résidents, chauffage, entretien — chacun « automatique » (par défaut)
 * ou « je gère moi-même », ce que la nuit prochaine fera, et le bilan de la nuit dernière.
 * Onglet Hameau, section repliable.
 */
import { useMemo, useState } from 'react';
import { autopilotView } from '../lib/autopilot.ts';
import { useData, useGame } from '../state/GameContext.tsx';
import { cx } from './ui.tsx';

export function AutopilotCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const view = useMemo(() => autopilotView(data), [data]);
  const [busy, setBusy] = useState<string | null>(null);

  async function set(domain: string, on: boolean) {
    setBusy(domain);
    const r = await perform(
      () => api.action({ action_code: 'set_auto_management', params: { domain, on } }),
      (res) => (res.ok ? res.narrative ?? 'Réglage enregistré.' : undefined),
    );
    setBusy(null);
    if (r && !r.ok) toast('error', r.error ?? 'Réglage refusé.');
  }

  return (
    <div className="space-y-3 text-sm" data-testid="autopilot">
      <p className="text-ink-soft">Le hameau s'occupe seul de ces corvées chaque nuit. Vous pouvez reprendre la main à tout moment (réglage commun, sans énergie).</p>
      <ul className="space-y-2">
        {view.domains.map((d) => (
          <li key={d.def.id} className="rounded-xl bg-parchment-100 px-3 py-2" data-auto={d.def.id}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-ink">
                {d.def.icon} {d.def.label}
              </p>
              <div className="flex shrink-0 overflow-hidden rounded-full border border-wood-500 text-xs font-semibold" role="group" aria-label={`Gestion de ${d.def.label}`}>
                <button type="button" disabled={busy !== null} aria-pressed={d.on} onClick={() => !d.on && void set(d.def.id, true)} className={cx('min-h-9 px-3', d.on ? 'bg-moss-600 text-white' : 'bg-white text-ink-soft')}>
                  Auto
                </button>
                <button type="button" disabled={busy !== null} aria-pressed={!d.on} onClick={() => d.on && void set(d.def.id, false)} className={cx('min-h-9 px-3', !d.on ? 'bg-wood-600 text-white' : 'bg-white text-ink-soft')}>
                  Moi-même
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs leading-snug text-ink-soft">{d.on ? d.def.auto : d.def.manual}</p>
            <p className="mt-1 text-xs font-semibold leading-snug text-ink">
              {d.on ? 'Cette nuit : ' : 'En automatique, cette nuit : '}
              {d.tonight}
            </p>
          </li>
        ))}
      </ul>
      {view.lastNight.length > 0 && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">La nuit dernière</p>
          <ul className="mt-1 space-y-0.5 text-xs text-ink">
            {view.lastNight.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
