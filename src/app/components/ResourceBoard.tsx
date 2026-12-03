/**
 * Tableau de bord des ressources (V6.9), onglet Hameau : pénuries annoncées, météo des 7 prochaines
 * nuits, puis une ligne par ressource (réserve, solde du jour et de la semaine, petite courbe). Un appui
 * ouvre la fiche : flux de la nuit, courbe, usages, débouchés et comment s'en procurer.
 */
import { useMemo, useState } from 'react';
import { getAction } from '../engine.ts';
import { ActionSheet } from './ActionSheet.tsx';
import { ReserveSources } from './ReservesCard.tsx';
import { Sheet, cx } from './ui.tsx';
import { num } from '../lib/format.ts';
import { reserveReport, type ReserveSource } from '../lib/reserves.ts';
import { sparkPath, type BoardRow, type BoardStatus, type ResourceBoardView } from '../lib/resourceBoard.ts';
import { useData, useNow } from '../state/GameContext.tsx';

const TONE: Record<BoardStatus, string> = {
  short: 'text-ember-600',
  soon: 'text-wood-700',
  up: 'text-moss-700',
  down: 'text-ink-soft',
  flat: 'text-ink-soft',
};
const STROKE: Record<BoardStatus, string> = {
  short: 'var(--color-ember-600)',
  soon: 'var(--color-gold-500)',
  up: 'var(--color-moss-500)',
  down: 'var(--color-wood-500)',
  flat: 'var(--color-parchment-300)',
};
const WEEKDAY = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const weekday = (day: string, shift = 0) => WEEKDAY[(new Date(`${day}T12:00:00Z`).getUTCDay() + shift) % 7] ?? '';

function Spark({ row, w = 64, h = 22 }: { row: BoardRow; w?: number; h?: number }) {
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0 overflow-visible">
      <line x1={0} y1={h} x2={w} y2={h} stroke="var(--color-parchment-300)" strokeWidth={1} />
      <path d={sparkPath(row.series, w, h)} fill="none" stroke={STROKE[row.status]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Flows({ title, flows, sign }: { title: string; flows: BoardRow['tonightIn']; sign: '+' | '−' }) {
  if (flows.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{title}</p>
      <ul className="mt-0.5 space-y-0.5">
        {flows.map((f) => (
          <li key={f.label} className="flex justify-between gap-2">
            <span>{f.label}</span>
            <span className={cx('shrink-0 font-semibold tabular-nums', sign === '+' ? 'text-moss-700' : 'text-ember-600')}>
              {sign}
              {num(Math.round(f.qty * 10) / 10)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResourceSheet({ row, days, onClose, onAct }: { row: BoardRow; days: { day: string }[]; onClose: () => void; onAct: (src: ReserveSource) => void }) {
  const data = useData();
  const now = useNow(60_000);
  const sources = useMemo(() => reserveReport(data, now).find((l) => l.key === row.key)?.sources ?? [], [data, now, row.key]);
  return (
    <Sheet open onClose={onClose} title={`${row.icon} ${row.label} : ${row.stockText}`}>
      <div className="space-y-4 pb-4 text-sm leading-relaxed text-ink" data-resource-sheet={row.key}>
        {row.shortage && <p className={cx('rounded-xl px-3 py-2 font-semibold', row.status === 'short' ? 'bg-ember-100 text-ember-600' : 'bg-gold-100 text-wood-700')}>⚠️ {row.shortage}</p>}
        <div className="space-y-2 rounded-xl bg-parchment-100 px-3 py-2">
          <h3 className="font-semibold">Cette nuit</h3>
          {row.idle ? <p className="text-ink-soft">Rien ne la produit ni ne la consomme toute seule : à vous de l’employer ou de la vendre.</p> : null}
          <Flows title="Entrées" flows={row.tonightIn} sign="+" />
          <Flows title="Sorties" flows={row.tonightOut} sign="−" />
        </div>
        <div>
          <h3 className="font-semibold">Les 7 prochaines nuits</h3>
          <div className="mt-1 rounded-xl border border-parchment-200 bg-white p-2">
            <Spark row={row} w={300} h={60} />
            <div className="mt-1 flex justify-between text-[10px] text-ink-soft">
              <span>auj.</span>
              {days.map((d) => (
                // Point du matin, après la nuit de ce jour
                <span key={d.day}>{weekday(d.day, 1)}</span>
              ))}
            </div>
          </div>
          <p className="mt-1 text-ink-soft">
            Entrées +{num(Math.round(row.weekIn * 10) / 10)}, sorties −{num(Math.round(row.weekOut * 10) / 10)} : {row.weekText}. Dans 7 jours : {num(Math.floor(row.series.at(-1) ?? 0))} {row.unit}.
          </p>
        </div>
        <div>
          <h3 className="font-semibold">À quoi ça sert</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-soft">
            {row.uses.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
        {row.outlets.length > 0 && (
          <div>
            <h3 className="font-semibold">Débouchés</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-soft">
              {row.outlets.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </div>
        )}
        <ReserveSources sources={sources} onAct={onAct} />
      </div>
    </Sheet>
  );
}

/** Le tableau de bord (contenu du Fold « Ressources & prévisions » de l'onglet Hameau). */
export function ResourceBoard({ board }: { board: ResourceBoardView }) {
  const [open, setOpen] = useState<BoardRow | null>(null);
  const [action, setAction] = useState<ReserveSource | null>(null);
  const def = action?.actionCode ? getAction(action.actionCode) : undefined;
  const current = open ? board.rows.find((r) => r.key === open.key) ?? open : null;
  return (
    <div className="space-y-3" data-testid="resource-board">
      {board.alerts.length > 0 && (
        <ul className="space-y-1">
          {board.alerts.map((a) => (
            <li key={a.key}>
              <button
                type="button"
                onClick={() => setOpen(board.rows.find((r) => r.key === a.key) ?? null)}
                className={cx('flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold', a.urgent ? 'bg-ember-100 text-ember-600' : 'bg-gold-100 text-wood-700')}
                data-alert={a.key}
              >
                <span aria-hidden="true">{a.icon}</span>
                <span className="min-w-0 flex-1">{a.text}</span>
                <span aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] leading-tight" data-testid="forecast-days">
          {board.days.map((d, i) => (
            <div key={d.day} className={cx('rounded-lg py-1', d.tmin < 0 ? 'bg-river-100' : 'bg-parchment-100')}>
              <p className="font-semibold">{i === 0 ? 'ce soir' : weekday(d.day)}</p>
              <p className="tabular-nums">{Math.round(d.tmin)}°</p>
              <p className="text-ink-soft">{d.snow_cm > 0 ? '❄️' : d.precip_mm >= 1 ? '🌧️' : d.tmin < 0 ? '🥶' : '·'}</p>
            </div>
          ))}
        </div>
        <p className="mt-1 text-xs text-ink-soft">{board.weatherText} Chauffage, potager, chantiers des résidents, installations et commandes compris.</p>
      </div>
      <ul className="divide-y divide-parchment-200 rounded-xl border border-parchment-200 bg-white">
        {board.rows.map((r) => (
          <li key={r.key}>
            <button type="button" onClick={() => setOpen(r)} className="flex min-h-12 w-full items-center gap-2 px-2 py-1.5 text-left active:bg-parchment-100" data-resource={r.key}>
              <span className="w-6 shrink-0 text-center text-lg" aria-hidden="true">
                {r.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold leading-snug">
                  {r.label} <span className="font-normal tabular-nums text-ink-soft">{r.stockText}</span>
                </span>
                <span className={cx('block truncate text-xs', TONE[r.status], (r.status === 'short' || r.status === 'soon') && 'font-semibold')}>
                  {r.shortage ?? (r.idle ? r.dayText : `${r.dayText} · ${r.weekText}`)}
                </span>
              </span>
              <Spark row={r} />
              <span className="shrink-0 text-wood-500" aria-hidden="true">
                ›
              </span>
            </button>
          </li>
        ))}
      </ul>
      {current && !action && <ResourceSheet row={current} days={board.days} onClose={() => setOpen(null)} onAct={setAction} />}
      {action && def && (
        <ActionSheet
          def={def}
          holderId={null}
          preset={action.preset}
          onClose={() => {
            setAction(null);
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
