/**
 * Armée du village (V9.0) [GDD §5.24] : puissance, solde, nuits que la caisse peut tenir, vote en
 * cours, entraînement, recrutement et caserne. Une seule place : pli « Armée » d'Économie → Monde.
 */
import { useMemo, useState } from 'react';
import { constants as C } from '../engine.ts';
import { ARMY_VOTE_BUSY, armyView } from '../lib/army.ts';
import { eur } from '../lib/format.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, More, Segmented, cx } from './ui.tsx';

const QTY = ['1', '5', '10'] as const;
type Qty = (typeof QTY)[number];
const mult = (n: number) => `× ${n.toFixed(2).replace('.', ',')}`;

export function ArmyCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(60_000);
  const [qty, setQty] = useState<Qty>('1');
  const [busy, setBusy] = useState(false);
  const view = useMemo(() => armyView(data, now, Number(qty)), [data, now, qty]);
  const off = busy || data.village.is_defeated;
  const o = view.order;
  const p = view.power;
  const b = view.barracks;

  async function act(action_code: string, params: Record<string, unknown> = {}, quantity?: number) {
    setBusy(true);
    const r = await perform(() => api.action({ action_code, params, ...(quantity ? { quantity } : {}) }), (res) => (res.ok ? res.narrative ?? 'C’est fait.' : undefined));
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }

  return (
    <div className="space-y-3" data-army>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { label: 'Puissance', value: String(p.total), sub: view.troops > 0 ? `menace −${String(view.threatDrop).replace('.', ',')} %/nuit` : 'aucune troupe' },
          { label: 'Solde', value: eur(view.pay), sub: 'par nuit' },
          { label: 'La caisse tient', value: view.nights === null ? '—' : view.nights > 99 ? '99+' : String(view.nights), sub: view.nights === null ? 'pas de solde' : `nuit${view.nights > 1 ? 's' : ''} sans recette` },
        ].map((x) => (
          <div key={x.label} className="rounded-xl bg-parchment-100 px-1 py-2">
            <p className="text-[11px] uppercase tracking-wide text-ink-soft">{x.label}</p>
            <p className={cx('font-serif text-xl leading-tight tabular-nums', x.label === 'La caisse tient' && view.nights !== null && view.nights < 3 && 'text-ember-600')}>{x.value}</p>
            <p className="text-[11px] leading-tight text-ink-soft">{x.sub}</p>
          </div>
        ))}
      </div>
      <p className={cx('rounded-xl px-3 py-2 text-sm font-semibold', view.unpaid ? 'bg-ember-100 text-ember-600' : 'bg-gold-100 text-ink')} data-army-tip>
        👉 {view.tip}
      </p>

      {o && (
        <section className="rounded-xl border border-gold-500/50 bg-gold-50 p-3" data-army-order>
          <p className="text-sm font-semibold text-ink">
            🗳️ {o.text} — {eur(o.cost)}
          </p>
          <p className="text-xs text-ink-soft">
            Proposé par {o.by} · {o.yes} oui, {o.no} non · {o.needed} oui suffisent · {o.deadline}
            {o.waitingCash && ' · majorité atteinte, on attend que la caisse suive'}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button size="sm" variant={o.mine === true ? 'moss' : 'secondary'} className="min-h-11" aria-pressed={o.mine === true} disabled={off} onClick={() => void act('vote_army_order', { answer: 'yes' })}>
              {o.mine === true ? '✓ Oui' : 'Oui'}
            </Button>
            <Button size="sm" variant={o.mine === false ? 'danger' : 'secondary'} className="min-h-11" aria-pressed={o.mine === false} disabled={off} onClick={() => void act('vote_army_order', { answer: 'no' })}>
              {o.mine === false ? '✓ Non' : 'Non'}
            </Button>
          </div>
        </section>
      )}

      {view.troops > 0 && (
        <div>
          <Button className="w-full" variant="moss" disabled={off || data.me.action_points < 1 || !!view.drill.blocked} onClick={() => void act('train_troops')}>
            🎖️ Entraîner les troupes (1 ⚡)
          </Button>
          <p className="mt-1 text-xs text-ink-soft">
            {view.drill.blocked ?? (data.me.action_points < 1 ? 'Plus d’énergie aujourd’hui : elle revient cette nuit.' : `${view.drill.done}/${C.ARMY_DRILL_TEAM} joueurs aujourd’hui : le ${C.ARMY_DRILL_TEAM}ᵉ entraînement compte double.`)}
          </p>
        </div>
      )}

      {view.troops > 0 && view.myPole && (
        <section className="flex items-center gap-2 rounded-xl border border-moss-600/40 bg-white px-3 py-2" data-my-pole>
          <span className="w-7 shrink-0 text-center text-xl" aria-hidden="true">
            {view.myPole.def.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">
              Mon pôle : {view.myPole.def.label} <span className="font-normal text-ink-soft">niv. {view.myPole.level}/{C.ARMY_POLE_LEVELS.length}</span>
            </p>
            <p className="text-xs text-ink-soft">
              {view.myPole.next ? `Niveau ${view.myPole.level + 1} (${view.myPole.next.done}/${view.myPole.next.steps}) : ${view.myPole.nextEffect}` : view.myPole.effect}
            </p>
            {view.myPole.blocked && view.myPole.next && <p className="text-xs text-ink-soft">{view.myPole.blocked}</p>}
          </div>
          {view.myPole.next && !view.myPole.blocked && (
            <Button size="sm" variant="moss" className="min-h-11 shrink-0" disabled={off} onClick={() => void act('develop_pole')}>
              {eur(view.myPole.next.cost_eur)}
            </Button>
          )}
        </section>
      )}

      <section>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base text-ink">
            Troupes <span className="text-xs text-ink-soft">{view.lodged}/{view.cap} places{view.lodged >= view.cap && ', caserne pleine'}</span>
          </h3>
          <div className="w-36 shrink-0">
            <Segmented<Qty> value={qty} onChange={setQty} options={QTY.map((q) => ({ id: q, label: `×${q}` }))} />
          </div>
        </div>
        <ul className="mt-2 divide-y divide-parchment-200 rounded-xl border border-parchment-200 bg-white">
          {view.units.filter((u) => !u.locked || u.count > 0).map((u) => (
            <li key={u.def.id} className="flex items-center gap-2 px-3 py-2" data-unit={u.def.id}>
              <span className="w-7 shrink-0 text-center text-xl" aria-hidden="true">
                {u.def.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug">
                  {u.def.plural} {u.count > 0 && <Badge tone="moss">{u.count}</Badge>}
                </p>
                <p className="text-xs text-ink-soft">
                  <strong className="text-ink">{eur(u.cost)}</strong> · puissance {u.def.power * Number(qty)} · solde {eur(u.def.pay_eur * Number(qty))}/nuit
                </p>
                {u.blocked && u.blocked !== ARMY_VOTE_BUSY && !u.blocked.startsWith('Caserne pleine') && <p className="text-xs text-ember-700">{u.blocked}</p>}
              </div>
              <Button size="sm" className="min-h-11 shrink-0" aria-label={`${u.vote ? 'Proposer' : 'Recruter'} ${qty} ${(qty === '1' ? u.def.label : u.def.plural).toLowerCase()}`} variant={u.vote ? 'secondary' : 'primary'} disabled={off || !!u.blocked} onClick={() => void act('recruit_troops', { unit: u.def.id }, Number(qty))}>
                {u.vote ? '🗳️ Proposer' : 'Recruter'}
              </Button>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-xs text-ink-soft">
          {o ? 'Une demande à la fois : tranchez d’abord le vote en cours.' : `Payé par la caisse. Sans vote : ${eur(view.freeLeft)} aujourd’hui.`}
        </p>
        {view.units.some((u) => u.locked && u.count === 0) && (
          <p className="mt-1 text-xs text-ink-soft">
            🔒 {view.units.filter((u) => u.locked && u.count === 0).map((u) => `${u.def.icon} ${u.def.plural} (Acte ${'I'.repeat(u.def.act)})`).join(' · ')}
          </p>
        )}
      </section>

      <section>
        <h3 className="font-display text-base text-ink">🏰 Caserne : {b.def.name.toLowerCase()} <span className="text-xs text-ink-soft">niveau {b.def.level}/{C.BARRACKS_LEVELS.length}</span></h3>
        {b.next ? (
          <>
            <Button className="mt-1 w-full" variant="secondary" disabled={off || !!b.blocked} onClick={() => void act('upgrade_barracks')}>
              {b.next.cost_eur > view.freeLeft ? '🗳️ ' : ''}Agrandir : {b.next.cap} places — {eur(b.next.cost_eur)}
            </Button>
            {b.blocked && b.blocked !== ARMY_VOTE_BUSY && <p className="mt-1 text-xs text-ink-soft">{b.blocked}</p>}
          </>
        ) : (
          <p className="text-sm text-ink-soft">Niveau maximal : {b.def.cap} places.</p>
        )}
      </section>

      <More label="Pôles de chacun et calcul de la puissance">
        <ul className="space-y-1.5 text-sm" data-poles>
          {view.poles.map((x) => (
            <li key={x.def.role}>
              <span className="font-semibold">
                {x.def.icon} {x.def.label} — {x.mine ? 'vous' : x.who}
              </span>{' '}
              <span className="text-xs text-ink-soft">niv. {x.level}/{C.ARMY_POLE_LEVELS.length} · {x.effect}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-soft">
          Chacun développe son pôle une fois par jour, sans vote. La caisse du village paie de {eur(C.ARMY_POLE_LEVELS[0]!.cost_eur)} à {eur(C.ARMY_POLE_LEVELS[C.ARMY_POLE_LEVELS.length - 1]!.cost_eur)} par versement, jamais votre bourse.
        </p>
        <ul className="space-y-0.5 text-sm">
          {[
            ['Troupes', String(p.base)],
            [`Expérience (${Math.round(view.xp)}/100)`, mult(p.xpMult)],
            [`Moral des troupes (${Math.round(view.morale)}/100)`, mult(p.moraleMult)],
            ...(p.forgeMult > 1 ? [['Forge & arsenal', mult(p.forgeMult)]] : []),
            ['Dissuasion du hameau', `+ ${p.deterrence}`],
            ...(p.allies > 0 ? [['Renfort des pays alliés', `+ ${p.allies}`]] : []),
            ['Sociétés de défense installées', `+ ${p.companies}`],
            ['Puissance', String(p.total)],
          ].map(([l, x]) => (
            <li key={l} className={cx('flex justify-between', l === 'Puissance' && 'border-t border-parchment-200 pt-1 font-semibold')}>
              <span>{l}</span>
              <span className="tabular-nums">{x}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-soft">
          Au-delà de {eur(C.ARMY_FREE_DAILY_EUR)} par jour pour tout le village, recruter ou agrandir (🗳️) demande la majorité. La solde part de la caisse chaque nuit, sans jamais la faire passer sous {eur(C.ARMY_TREASURY_FLOOR_EUR)}. Première nuit impayée : le moral chute. À partir de la {C.ARMY_DESERT_AFTER_NIGHTS}ᵉ d’affilée, un quart des troupes s’en va.
        </p>
      </More>
    </div>
  );
}
