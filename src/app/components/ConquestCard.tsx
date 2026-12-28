/**
 * Conquêtes (V9.1) [GDD §5.25] : où l'on en est (4 étapes), campagne en cours, territoires attaquables
 * avec chances, pertes et coût, territoires tenus. Une seule place : pli « Conquêtes » d'Économie → Monde.
 */
import { useMemo, useState } from 'react';
import { constants as C } from '../engine.ts';
import { CONQUEST_STEPS, conquestView, costText, lossText, type TerritoryRow } from '../lib/conquest.ts';
import { eur } from '../lib/format.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, More, cx } from './ui.tsx';

const mult = (n: number) => `× ${n.toFixed(2).replace('.', ',')}`;
const tone = (chance: number) => (chance >= 70 ? 'text-moss-700' : chance >= 40 ? 'text-wood-700' : 'text-ember-600');
const SHOWN = 3;

function Odds({ row }: { row: TerritoryRow }) {
  return (
    <div className="shrink-0 text-center">
      <p className={cx('font-serif text-xl leading-tight tabular-nums', tone(row.odds.chance))}>{row.odds.chance} %</p>
      <p className="text-[11px] leading-tight text-ink-soft">de chances</p>
    </div>
  );
}

export function ConquestCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(60_000);
  const [busy, setBusy] = useState(false);
  const view = useMemo(() => conquestView(data, now), [data, now]);
  const off = busy || data.village.is_defeated;
  const k = view.campaign;
  const at = CONQUEST_STEPS.findIndex((s) => s.id === view.step);

  async function act(action_code: string, params: Record<string, unknown>) {
    setBusy(true);
    const r = await perform(() => api.action({ action_code, params }), (res) => (res.ok ? res.narrative ?? 'C’est fait.' : undefined));
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }

  const target = (t: TerritoryRow) => (
    <li key={t.def.id} className="px-3 py-2.5" data-territory={t.def.id}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">
            {t.flag} {t.def.name} {t.best && !view.locked && <Badge tone="gold">Conseillé</Badge>}
          </p>
          <p className="text-xs text-ink-soft">{t.facts}</p>
          <p className="text-xs text-ink">
            Rapporte <strong>{eur(t.tribute)}</strong> par nuit, butin {eur(t.loot)}
          </p>
          <p className="text-xs text-ink-soft">Coût : {costText(t.cost)}</p>
          <p className="text-xs text-ink-soft">{lossText(t.odds).replace(/^t/, 'T')}</p>
        </div>
        <Odds row={t} />
      </div>
      {!view.locked && !view.closed && (
        <Button size="sm" className="mt-1.5 min-h-11 w-full" variant={t.best ? 'primary' : 'secondary'} disabled={off || !!t.blocked} onClick={() => void act('launch_campaign', { territory: t.def.id })}>
          🗳️ Proposer cette campagne
        </Button>
      )}
      {!view.locked && !view.closed && t.blocked && <p className="mt-1 text-xs text-ember-600">{t.blocked}</p>}
    </li>
  );

  return (
    <div className="space-y-3" data-conquest>
      <ol className="grid grid-cols-4 gap-1 text-center text-[11px]" aria-label="Étapes d’une conquête">
        {CONQUEST_STEPS.map((s, i) => (
          <li key={s.id} aria-current={i === at && !view.locked ? 'step' : undefined} className={cx('rounded-lg px-1 py-1.5', i === at && !view.locked ? 'bg-moss-600 font-semibold text-white' : 'bg-parchment-100 text-ink-soft')}>
            {i + 1}. {s.label}
          </li>
        ))}
      </ol>
      <p className="rounded-xl bg-gold-100 px-3 py-2 text-sm font-semibold text-ink" data-conquest-tip>
        👉 {view.tip}
      </p>

      {view.last && !k && (
        <p className={cx('rounded-xl px-3 py-2 text-sm', view.last.won ? 'bg-moss-100' : 'bg-ember-100')} data-conquest-last>
          {view.last.won ? `🚩 Dernière bataille : ${view.last.name} est à nous, ${eur(view.last.loot_eur)} de butin.` : `🏳️ Dernière bataille : ${view.last.name} a tenu bon (${view.last.chance} % de chances).`}
        </p>
      )}

      {k && (
        <section className="rounded-xl border border-gold-500/50 bg-white p-3" data-campaign>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">
                {k.row.flag} {k.row.def.name}
              </p>
              <p className="text-xs text-ink-soft">{k.row.facts}</p>
              <p className="text-xs text-ink">
                Puissance {k.row.odds.attack} contre {k.row.odds.defenders}
              </p>
              <p className="text-xs text-ink-soft">{lossText(k.row.odds).replace(/^t/, 'T')}</p>
              {k.status === 'vote' && <p className="text-xs text-ink-soft">Coût : {costText(k.row.cost)}</p>}
            </div>
            <Odds row={k.row} />
          </div>
          {k.status === 'vote' ? (
            <>
              <p className="mt-1 text-xs text-ink-soft">
                Proposé par {k.by} · {k.yes} oui, {k.no} non · {k.needed} oui suffisent · jusqu’à {k.when}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Button size="sm" variant={k.mine === true ? 'moss' : 'secondary'} className="min-h-11" aria-pressed={k.mine === true} disabled={off} onClick={() => void act('vote_campaign', { answer: 'yes' })}>
                  {k.mine === true ? '✓ Oui' : 'Oui'}
                </Button>
                <Button size="sm" variant={k.mine === false ? 'danger' : 'secondary'} className="min-h-11" aria-pressed={k.mine === false} disabled={off} onClick={() => void act('vote_campaign', { answer: 'no' })}>
                  {k.mine === false ? '✓ Non' : 'Non'}
                </Button>
              </div>
            </>
          ) : (
            <div className="mt-2 space-y-2">
              {k.roles.map((r) => (
                <Button key={r.def.id} variant={r.def.id === k.suggested && !k.helpBlocked ? 'moss' : 'secondary'} className="w-full" data-role={r.def.id} disabled={off || data.me.action_points < 1 || !!r.blocked} onClick={() => void act('prepare_campaign', { role: r.def.id })}>
                  <span className="flex w-full items-center justify-between gap-2 text-left">
                    <span>
                      {r.def.icon} {r.def.label} (1 ⚡)
                      <span className="block text-xs font-normal opacity-90">{r.gain}</span>
                    </span>
                    <span className="text-xs tabular-nums">
                      {r.done}/{C.CAMPAIGN_ROLE_MAX}
                    </span>
                  </span>
                </Button>
              ))}
              <p className="text-xs text-ink-soft">{k.helpBlocked ?? (data.me.action_points < 1 ? 'Plus d’énergie aujourd’hui : elle revient cette nuit.' : `Une aide par jour et par joueur · ${k.helpedToday} aujourd’hui.`)}</p>
            </div>
          )}
        </section>
      )}

      {!k && view.targets.length > 0 && (
        <section>
          <h3 className="font-display text-base text-ink">Territoires à portée</h3>
          <ul className="mt-1 divide-y divide-parchment-200 rounded-xl border border-parchment-200 bg-white">{view.targets.slice(0, SHOWN).map(target)}</ul>
          {view.targets.length > SHOWN && (
            <More label={`Voir les ${view.targets.length - SHOWN} autres`}>
              <ul className="divide-y divide-parchment-200 rounded-xl border border-parchment-200 bg-white">{view.targets.slice(SHOWN).map(target)}</ul>
            </More>
          )}
        </section>
      )}

      <More label={view.held.length > 0 ? `Nos territoires (${view.held.length}) : ${eur(view.tribute)} par nuit` : 'Progression'}>
        {view.progress.map((p) => (
          <div key={p.country}>
            <p className="flex justify-between text-xs">
              <span>
                {p.flag} {p.country === 'ES' ? 'Province de Lleida' : p.name}
              </span>
              <span className="tabular-nums">
                {p.held}/{p.total}
              </span>
            </p>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-parchment-200">
              <div className="h-full rounded-full bg-moss-500" style={{ width: `${Math.round((100 * p.held) / p.total)}%` }} />
            </div>
          </div>
        ))}
        {view.held.length > 0 && (
          <ul className="space-y-0.5 text-sm">
            {view.held.map((h) => (
              <li key={h.def.id} className="flex justify-between gap-2">
                <span>
                  {h.flag} {h.def.name}
                </span>
                <span className="shrink-0 tabular-nums">{eur(h.tribute)}/nuit</span>
              </li>
            ))}
          </ul>
        )}
      </More>

      <More label="Comment ça marche">
        <p className="text-xs text-ink-soft">
          On n’attaque qu’un territoire qui touche les nôtres. Si le village vote oui, la caisse paie et la bataille a lieu la nuit du lendemain. Défaite : {C.CONQUEST_REST_DAYS} jours de repos. Vos maisons, vos champs et votre argent privé ne risquent rien.
        </p>
        {(k?.row ?? view.targets[0]) && (() => {
          const { odds, def } = (k?.row ?? view.targets[0])!;
          const d = odds.defense;
          return (
            <ul className="space-y-0.5 text-sm">
              {[
                ['Puissance de l’armée', String(odds.power)],
                ['Coups de main d’assaut', mult(odds.assaultMult)],
                ['Neige du jour en montagne', mult(odds.snowMult)],
                [`Défense : ${def.name} (population)`, String(d.base)],
                ['Relief', mult(d.relief)],
                ...(d.capital > 1 ? [['Capitale', mult(d.capital)]] : []),
                ...(d.home < 1 ? [['On y connaît tout le monde', mult(d.home)]] : []),
                ['Résistance du pays entamé', mult(d.resistance)],
                ['Coups de main de renseignement', mult(odds.intelMult)],
              ].map(([l, x]) => (
                <li key={l} className="flex justify-between gap-2">
                  <span>{l}</span>
                  <span className="shrink-0 tabular-nums">{x}</span>
                </li>
              ))}
            </ul>
          );
        })()}
        <p className="text-xs text-ink-soft">
          Chances = P² ÷ (P² + D²), entre {C.CONQUEST_CHANCE_MIN} et {C.CONQUEST_CHANCE_MAX} %. Populations réelles : Idescat 2025, Departament d’Estadística d’Andorre 2025.
        </p>
      </More>
    </div>
  );
}
