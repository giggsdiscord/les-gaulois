/**
 * Confessionnal (V7.1) : se confesser chaque jour (gros bouton), la pénitence imposée à faire, la grâce
 * du jour et sa série ; pour Brunel, les ouailles à confesser (pénitence au choix, offrande).
 * Onglet Taverne (carte unique, Fold « Confessionnal »).
 */
import { useMemo, useState } from 'react';
import { constants as C } from '../engine.ts';
import { eur } from '../lib/format.ts';
import { confessionView, flames } from '../lib/confession.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, cx } from './ui.tsx';

export function ConfessionCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(60_000);
  const cv = useMemo(() => confessionView(data, now), [data, now]);
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<Record<string, string>>({});

  async function run(action_code: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code, ...extra }),
      (res) => (res.ok ? res.narrative ?? 'C’est fait.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }

  const q = cv.quote;
  return (
    <div className="space-y-3" data-confession>
      <div
        className={cx(
          'rounded-xl border p-3',
          cv.status === 'done' ? 'border-parchment-200 bg-parchment-50' : 'border-gold-500 bg-gold-100 ring-2 ring-gold-500/50',
        )}
      >
        <div className="flex items-center gap-3">
          <span className={cx('text-3xl', cv.status !== 'done' && 'map-pulse')} aria-hidden>
            {cv.status === 'penance' ? cv.penance!.def.icon : cv.status === 'done' ? '🕊️' : '🕯️'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">
              {cv.status === 'penance'
                ? `Pénitence : ${cv.penance!.def.label} → +${eur(q.graceEur)}`
                : cv.status === 'done'
                  ? q.closedToday
                    ? 'Absous pour aujourd’hui'
                    : 'Confessé aujourd’hui'
                  : `Grâce du jour : +${eur(q.graceEur)}`}
            </p>
            <p className="text-xs text-ink-soft">
              Série : {flames(q.streak)} {q.streak} jour{q.streak > 1 ? 's' : ''} · demain {eur(q.tomorrowEur)} si vous revenez
            </p>
          </div>
          {cv.status === 'confess' && (
            <Button size="sm" disabled={busy} onClick={() => void run('confess')}>
              Me confesser
            </Button>
          )}
          {cv.status === 'penance' && (
            <Button size="sm" disabled={busy || cv.penance!.blocked !== null} onClick={() => void run('do_penance')}>
              {cv.penance!.def.energy > 0 ? `Faire (${cv.penance!.def.energy} ⚡)` : 'Faire'}
            </Button>
          )}
        </div>
        {cv.status === 'penance' && (
          <p className="mt-2 text-xs text-ink">
            {cv.penance!.def.text}
            {cv.penance!.donationEur > 0 && ` Don : ${eur(cv.penance!.donationEur)}.`} À faire <strong>{cv.penance!.due}</strong>, sinon La Gazette en parle.
            {cv.penance!.byBrunel && ' (Imposée par Brunel.)'}
            {cv.penance!.blocked && <span className="block text-ember-600">{cv.penance!.blocked}</span>}
          </p>
        )}
      </div>

      {cv.neglected && <p className="rounded-lg bg-ember-50 p-2 text-xs text-ember-700">⚠️ Votre dernière pénitence a été négligée : scandale dans La Gazette, série rompue.</p>}

      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Vos écarts à avouer</p>
        {cv.sins.length === 0 ? (
          <p className="text-sm text-ink-soft">Rien sur la conscience : la grâce tombe dès la confession.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {cv.sins.map((x, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span aria-hidden>{x.icon}</span>
                <span className="flex-1">{x.label}</span>
                <Badge tone={x.weight >= C.SIN_TEMPTATION_WEIGHT ? 'ember' : 'gold'}>gravité {x.weight}</Badge>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 text-xs text-ink-soft">Culpabilité : {cv.guilt} %. Une tentation non avouée paraît dans La Gazette de la nuit.</p>
      </div>

      {cv.isPriest && cv.flock.length > 0 && (
        <div data-flock>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
            Vos ouailles · offrande +{eur(C.CONFESSION_OFFERING_EUR)} par confession (1 ⚡)
          </p>
          <ul className="mt-1 space-y-1">
            {cv.flock.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-lg border border-parchment-200 bg-white p-2">
                <span aria-hidden>{m.emoji}</span>
                <span className="min-w-0 flex-1 text-sm">
                  {m.name}
                  {m.knownSins > 0 && <span className="text-xs text-ember-600"> · {m.knownSins} coup{m.knownSins > 1 ? 's' : ''} bas connu{m.knownSins > 1 ? 's' : ''}</span>}
                  {m.blocked && <span className="block text-xs text-ink-soft">{m.blocked}</span>}
                </span>
                {!m.blocked && (
                  <>
                    <select
                      aria-label={`Pénitence pour ${m.name}`}
                      className="max-w-[7.5rem] rounded border border-parchment-300 bg-white px-1 py-1 text-xs"
                      value={choice[m.id] ?? ''}
                      onChange={(e) => setChoice({ ...choice, [m.id]: e.target.value })}
                    >
                      <option value="">Au sort</option>
                      {C.PENANCES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.icon} {p.label}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      disabled={busy || data.me.action_points < 1}
                      onClick={() => void run('hear_confession', { target_player_id: m.id, params: choice[m.id] ? { penance: choice[m.id] } : {} })}
                    >
                      Confesser
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
