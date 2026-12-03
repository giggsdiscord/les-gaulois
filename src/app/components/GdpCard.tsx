/**
 * PIB & rang mondial (V6.8) [GDD §5.18] : PIB annualisé du hameau, PIB par habitant, prochain pays
 * à dépasser, classement face aux vrais pays (Banque mondiale), Acte IV « Puissance souveraine ».
 * Pli `eco-gdp` de l'onglet Économie (seul endroit où la carte apparaît).
 */
import { useMemo, useState } from 'react';
import { compactEur, gdpView, ladderWindow } from '../lib/gdp.ts';
import { sparkPoints } from '../lib/funds.ts';
import { eur } from '../lib/format.ts';
import { useData } from '../state/GameContext.tsx';
import { Badge, Button, Segmented, cx } from './ui.tsx';

type Mode = 'pc' | 'total';
const MODE_KEY = 'les-gaulois-gdp-mode';
function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'total' ? 'total' : 'pc';
  } catch {
    return 'pc';
  }
}

const signedPct = (n: number | null) => (n === null ? null : `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1).replace('.', ',')} % en 7 jours`);

export function GdpCard() {
  const data = useData();
  const g = useMemo(() => gdpView(data), [data]);
  const [all, setAll] = useState(false);
  const [mode, setModeState] = useState<Mode>(readMode);
  const setMode = (m: Mode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* préférence non gardée */
    }
  };
  const total = mode === 'total';
  const ladder = total ? g.ladderTotal : g.ladder;
  const rows = all ? ladder : ladderWindow(ladder);
  const pts = sparkPoints(g.history, 100, 28);
  const week = signedPct(g.weekChange);
  return (
    <div className="space-y-3" data-gdp>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-parchment-100 p-2">
          <p className="text-[11px] uppercase tracking-wide text-ink-soft">PIB annuel</p>
          <p className="font-serif text-xl leading-tight">{compactEur(g.gdp)}</p>
          {week && <p className={cx('text-xs', (g.weekChange ?? 0) >= 0 ? 'text-moss-700' : 'text-ember-700')}>{week}</p>}
        </div>
        <div className="rounded-xl bg-parchment-100 p-2">
          <p className="text-[11px] uppercase tracking-wide text-ink-soft">Par habitant</p>
          <p className="font-serif text-xl leading-tight">{compactEur(g.perCapita)}</p>
          <p className="text-xs text-ink-soft">{g.population} habitant{g.population > 1 ? 's' : ''}</p>
        </div>
      </div>
      {pts && (
        <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-7 w-full" aria-hidden>
          <polyline points={pts} fill="none" strokeWidth={1.5} vectorEffect="non-scaling-stroke" className="stroke-gold-500" />
        </svg>
      )}
      <Segmented<Mode>
        value={mode}
        onChange={setMode}
        options={[
          { id: 'pc', label: 'Par habitant' },
          { id: 'total', label: 'PIB nominal' },
        ]}
      />
      <p className="text-sm font-semibold">{total ? g.headlineTotal : g.headline}</p>

      {total && g.nextTotal && (
        <div className="rounded-xl border border-gold-500/50 bg-gold-100/60 p-2" data-gdp-next>
          <p className="text-sm">
            Prochain pays : <strong>{g.nextTotal.row.flag} {g.nextTotal.row.name}</strong> ({compactEur(g.nextTotal.row.gdp_eur)} par an{g.nextTotal.row.estimate ? ', estimation' : ''})
          </p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-parchment-200">
            <div className="h-full rounded-full bg-gold-500" style={{ width: `${Math.max(g.nextTotal.pct, 1)}%` }} />
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Encore {compactEur(g.nextTotal.gap)} de PIB par an ; le hameau en fait {g.nextTotal.pct < 0.1 ? 'moins de 0,1' : g.nextTotal.pct.toFixed(1).replace('.', ',')} %.
          </p>
        </div>
      )}

      {!total && g.next && (
        <div className="rounded-xl border border-gold-500/50 bg-gold-100/60 p-2" data-gdp-next>
          <p className="text-sm">
            Prochain pays : <strong>{g.next.row.flag} {g.next.row.name}</strong> ({compactEur(g.next.row.pcap_eur ?? 0)} par habitant)
          </p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-parchment-200">
            <div className="h-full rounded-full bg-gold-500" style={{ width: `${g.next.pct}%` }} />
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            Encore {compactEur(g.next.gapPc)} par habitant, soit {compactEur(g.next.gapGdp)} de PIB en plus par an.
          </p>
        </div>
      )}

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-soft">D’où vient le PIB</p>
        <ul className="space-y-1">
          {g.parts.map((p) => (
            <li key={p.key} className="flex items-center gap-2 text-sm">
              <span aria-hidden>{p.icon}</span>
              <span className="min-w-0 flex-1 truncate">{p.label}</span>
              <span className="tabular-nums text-ink-soft">{p.pct} %</span>
              <strong className="w-20 text-right tabular-nums">{compactEur(p.eur)}</strong>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-soft">
          {total ? `Classement en PIB nominal · ${g.rankTotal}ᵉ sur ${g.ofTotal}` : `Classement par habitant · ${g.rank}ᵉ sur ${g.of}`}
        </p>
        <ol className="divide-y divide-parchment-200 rounded-xl border border-parchment-200 bg-white" data-gdp-ladder>
          {rows.map((r) => (
            <li key={r.iso3} className={cx('flex items-center gap-2 px-3 py-1.5 text-sm', r.me && 'bg-gold-100 font-semibold')}>
              <span className="w-6 text-xs tabular-nums text-ink-soft">{ladder.indexOf(r) + 1}</span>
              <span aria-hidden>{r.flag}</span>
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              <span className="tabular-nums">{compactEur(total ? r.gdp : r.pcap)}</span>
            </li>
          ))}
        </ol>
        <Button size="sm" variant="ghost" className="mt-1 w-full" onClick={() => setAll(!all)}>
          {all ? 'Autour du hameau seulement' : 'Tout le classement'}
        </Button>
        <p className="mt-1 text-[11px] text-ink-soft">
          {g.source === 'demo'
            ? 'Chiffres des pays simulés (démo).'
            : g.source === 'live'
              ? `Chiffres réels de la Banque mondiale (PIB nominal, dollars courants convertis en euros), relevés le ${g.updatedDay?.split('-').reverse().join('/')}.`
              : 'Chiffres de la Banque mondiale (relevé de novembre 2026), mis à jour chaque nuit.'}{' '}
          PIB du hameau = toutes les sources ci-dessus, ramenées sur un an.
        </p>
      </div>

      <div data-gdp-sovereign>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-soft">
          Acte IV — Puissance souveraine {g.sovereign.tier > 0 && <Badge tone="gold">{g.sovereign.name}</Badge>}
        </p>
        <ul className="space-y-2">
          {g.sovereign.tiers.map((t) => (
            <li key={t.def.tier} className={cx('rounded-xl border p-2', t.reached ? 'border-moss-500/50 bg-moss-100/60' : 'border-parchment-200 bg-white')}>
              <p className="text-sm font-semibold">
                {t.def.icon} {t.def.name} {t.reached ? '✓' : <span className="font-normal text-ink-soft">· prime {eur(t.def.bonus_eur)}</span>}
              </p>
              {!t.reached && (
                <ul className="mt-1 space-y-0.5 text-xs">
                  {t.conditions.map((c) => (
                    <li key={c.label} className={c.ok ? 'text-moss-700' : 'text-ink-soft'}>
                      {c.ok ? '✓' : '○'} {c.label}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1 text-xs text-ink-soft">{t.def.summary}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
