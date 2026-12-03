/**
 * Réserves du hameau (V4.6) : quantité, rythme, durée restante ; un appui ouvre le détail (d'où ça
 * vient, où ça part, comment en avoir). V6.3 : en tête de l'onglet « Aujourd'hui », repliable en
 * bande compacte (`compact` : les réserves qui baissent ou manquent d'abord).
 */
import { useMemo, useState } from 'react';
import { getAction } from '../engine.ts';
import { ActionSheet } from './ActionSheet.tsx';
import { Button, Sheet, cx } from './ui.tsx';
import { reserveReport, type ReserveLine, type ReserveSource } from '../lib/reserves.ts';
import { useData, useNow } from '../state/GameContext.tsx';

/** Détail d'une réserve : d'où elle vient, où elle part, combien de temps elle tient, comment en avoir. */
function ReserveSheet({ line, onClose, onAct }: { line: ReserveLine; onClose: () => void; onAct: (source: ReserveSource) => void }) {
  return (
    <Sheet open onClose={onClose} title={`${line.emoji} ${line.label} : ${line.display}`}>
      <div className="space-y-4 pb-4 text-sm leading-relaxed text-ink">
        <div>
          <h3 className="font-semibold">Chaque jour</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-soft">
            {line.daily.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">À quoi ça sert</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-soft">
            {line.uses.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">Comment s'en procurer</h3>
          <ul className="mt-1 space-y-2">
            {line.sources.map((src) => (
              <li key={src.label} className="rounded-xl bg-parchment-100 px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug">{src.label}</p>
                    <p className="text-ink-soft">{src.detail}</p>
                    <p className="text-xs text-ink-soft">{src.mine ? 'Vous pouvez le faire' : `Qui : ${src.who}`}</p>
                  </div>
                  {src.actionCode && src.mine && (
                    <Button size="sm" className="shrink-0" onClick={() => onAct(src)}>
                      {src.actionCode === 'buy_supplies' ? 'Commander' : 'Faire'}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Sheet>
  );
}

/** Nombre de tuiles de la bande compacte (le reste : « Tout voir »). */
export const RESERVES_COMPACT = 6;

/** Ordre d'affichage : ce qui manque ou baisse vite d'abord, puis l'ordre du rapport. */
function byUrgency(lines: ReserveLine[]): ReserveLine[] {
  const rank = (l: ReserveLine) => (l.low ? 0 : l.daysLeft !== null && l.daysLeft < 7 ? 1 : 2);
  return [...lines].map((l, i) => ({ l, i })).sort((a, b) => rank(a.l) - rank(b.l) || a.i - b.i).map((x) => x.l);
}

/** « Réserves du hameau » : quantité, rythme de consommation, et le détail en un appui (V4.6, compact en V6.3). */
export function ReservesCard() {
  const data = useData();
  const now = useNow(60_000);
  const lines = useMemo(() => reserveReport(data, now), [data, now]);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<ReserveLine | null>(null);
  const [action, setAction] = useState<ReserveSource | null>(null);
  const def = action?.actionCode ? getAction(action.actionCode) : undefined;
  const sorted = useMemo(() => byUrgency(lines), [lines]);
  const shown = all ? lines : sorted.slice(0, RESERVES_COMPACT);
  return (
    <section aria-label="Réserves du hameau">
      <div className="grid grid-cols-3 gap-1.5">
        {shown.map((l) => (
          <button
            key={l.key}
            onClick={() => setOpen(l)}
            className={cx('rounded-xl px-1 py-1.5 text-center active:brightness-95', l.low ? 'bg-ember-100' : 'bg-white/80 border border-parchment-200')}
          >
            <p className="text-base leading-none">{l.emoji}</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums leading-tight">{l.display}</p>
            <p className="truncate text-[10px] text-ink-soft">{l.label}</p>
            {l.daysLeft !== null && l.key !== 'tools' ? (
              <p className={cx('text-[10px] font-semibold leading-tight', l.daysLeft < 7 ? 'text-ember-700' : 'text-ink-soft')}>≈ {l.daysLeft} j</p>
            ) : (
              <p className={cx('truncate text-[10px] leading-tight', l.perDay !== null && l.perDay < 0 ? 'text-ember-700' : 'text-ink-soft')}>{l.rate}</p>
            )}
          </button>
        ))}
      </div>
      {lines.length > RESERVES_COMPACT && (
        <button onClick={() => setAll(!all)} className="mt-1 min-h-9 w-full text-center text-xs font-semibold text-wood-700">
          {all ? 'Moins de réserves' : `Toutes les réserves (${lines.length}) ›`}
        </button>
      )}
      {open && !action && <ReserveSheet line={open} onClose={() => setOpen(null)} onAct={(src) => setAction(src)} />}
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
    </section>
  );
}
