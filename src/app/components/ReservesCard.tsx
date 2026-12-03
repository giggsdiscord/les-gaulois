/**
 * Réserves du hameau (V4.6) : quantité, rythme, durée restante ; un appui ouvre le détail (d'où ça
 * vient, où ça part, comment en avoir). V6.3 : en tête de l'onglet « Aujourd'hui », repliable en
 * bande compacte (`compact` : les réserves qui baissent ou manquent d'abord). V6.4 : quatre tuiles
 * (Vivres, Matériaux, Électricité, Argent), chacune ouvre la liste de ses réserves.
 */
import { useMemo, useState } from 'react';
import { getAction } from '../engine.ts';
import { ActionSheet } from './ActionSheet.tsx';
import { Button, Sheet, cx } from './ui.tsx';
import { type ReserveLine, type ReserveSource } from '../lib/reserves.ts';
import { reserveGroups, type ReserveGroup } from '../lib/reserveGroups.ts';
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
        <ReserveSources sources={line.sources} onAct={onAct} />
      </div>
    </Sheet>
  );
}

/** « Comment s'en procurer » : chaque source, avec un bouton quand le joueur peut le faire (réutilisé par le tableau de bord, V6.9). */
export function ReserveSources({ sources, onAct }: { sources: ReserveSource[]; onAct: (source: ReserveSource) => void }) {
  if (sources.length === 0) return null;
  return (
    <div>
      <h3 className="font-semibold">Comment s'en procurer</h3>
      <ul className="mt-1 space-y-2">
        {sources.map((src) => (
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
  );
}

/** Fiche d'un groupe (V6.4) : chaque réserve du groupe, un appui ouvre son détail. */
function GroupSheet({ group, onClose, onLine }: { group: ReserveGroup; onClose: () => void; onLine: (line: ReserveLine) => void }) {
  return (
    <Sheet open onClose={onClose} title={`${group.emoji} ${group.label}`}>
      <ul className="divide-y divide-parchment-200 pb-4" data-testid={`group-${group.id}`}>
        {group.lines.map((l) => (
          <li key={l.key}>
            <button type="button" onClick={() => onLine(l)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left active:bg-parchment-100" data-line={l.key}>
              <span className="w-7 shrink-0 text-center text-xl" aria-hidden="true">
                {l.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug text-ink">{l.label}</span>
                <span className={cx('block text-xs', l.low || (l.daysLeft !== null && l.daysLeft < 7 && l.key !== 'tools') ? 'text-ember-700' : 'text-ink-soft')}>
                  {l.daysLeft !== null && l.key !== 'tools' ? `≈ ${l.daysLeft} jours · ${l.rate}` : l.rate}
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{l.display}</span>
              <span className="shrink-0 text-wood-500" aria-hidden="true">
                ›
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** « Réserves du hameau » : quatre tuiles (Vivres, Matériaux, Électricité, Argent), le détail en un appui (V6.4). */
export function ReservesCard() {
  const data = useData();
  const now = useNow(60_000);
  const groups = useMemo(() => reserveGroups(data, now), [data, now]);
  const [group, setGroup] = useState<ReserveGroup | null>(null);
  const [open, setOpen] = useState<ReserveLine | null>(null);
  const [action, setAction] = useState<ReserveSource | null>(null);
  const def = action?.actionCode ? getAction(action.actionCode) : undefined;
  // La fiche suit les données fraîches
  const current = group ? groups.find((g) => g.id === group.id) ?? group : null;
  return (
    <section aria-label="Réserves du hameau" data-testid="reserves">
      <div className="grid grid-cols-4 gap-1.5">
        {groups.map((g) => (
          <button
            key={g.id}
            onClick={() => setGroup(g)}
            data-group={g.id}
            className={cx('min-w-0 rounded-xl px-1 py-1.5 text-center active:brightness-95', g.low ? 'bg-ember-100' : 'border border-parchment-200 bg-white/80')}
          >
            <p className="text-base leading-none">{g.emoji}</p>
            <p className="mt-0.5 truncate text-[13px] font-semibold tabular-nums leading-tight">{g.headline}</p>
            <p className="truncate text-[10px] font-semibold text-ink-soft">{g.label}</p>
            <p className={cx('truncate text-[10px] leading-tight', g.warn ? 'font-semibold text-ember-700' : 'text-ink-soft')}>{g.sub}</p>
          </button>
        ))}
      </div>
      {current && !open && <GroupSheet group={current} onClose={() => setGroup(null)} onLine={setOpen} />}
      {open && !action && <ReserveSheet line={open} onClose={() => setOpen(null)} onAct={(src) => setAction(src)} />}
      {action && def && (
        <ActionSheet
          def={def}
          holderId={null}
          preset={action.preset}
          onClose={() => {
            setAction(null);
            setOpen(null);
            setGroup(null);
          }}
        />
      )}
    </section>
  );
}
