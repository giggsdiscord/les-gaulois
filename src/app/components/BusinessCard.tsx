/**
 * Mes entreprises (V6.6) : le coffre qui se remplit pendant l'absence (gros bouton « Relever »),
 * les entreprises et leurs paliers ×2, le catalogue par Acte (revenus des vrais micro-États à
 * l'Acte III), le coffre à agrandir et l'intendant. Onglet Économie (carte unique).
 */
import { useMemo, useState } from 'react';
import { businessTaxPct, constants as C, dailyBonusQuote, dayKey } from '../engine.ts';
import { countdown, eur } from '../lib/format.ts';
import { bestOpening, bestUpgrade, businessBoard, businessView, type CatalogRow, type OwnedRow } from '../lib/business.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, ConfirmButton, cx } from './ui.tsx';

const euro2 = (n: number) => `${n.toFixed(2).replace('.', ',')} €`;

function OwnedLine({ o, best, busy, onUp }: { o: OwnedRow; best: boolean; busy: boolean; onUp: () => void }) {
  return (
    <li data-business={o.def.id} className="flex items-start gap-2 rounded-lg border border-parchment-200 bg-white p-2">
      <span className="text-2xl" aria-hidden>
        {o.def.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug">
          {o.def.label} <span className="font-normal text-ink-soft">· niv. {o.level}</span>
          {o.factor > 1 && <Badge tone="gold" className="ml-1">×{o.factor}</Badge>}
          {best && <Badge tone="moss" className="ml-1">conseillé</Badge>}
        </p>
        <p className="text-xs text-ink-soft">
          {euro2(o.rate)} / h{!o.maxed && ` → ${euro2(o.nextRate)}`}
          {o.milestone && ` · palier ×${C.BUSINESS_MILESTONE_FACTOR} au niveau ${o.milestone}`}
        </p>
        {o.blocked && !o.maxed && <p className="text-xs text-ember-600">{o.blocked}</p>}
        {o.maxed && <p className="text-xs text-ink-soft">Niveau maximal pour cet Acte.</p>}
      </div>
      {!o.maxed && (
        <Button size="sm" disabled={busy || o.blocked !== null} onClick={onUp}>
          {eur(o.nextCost)}
        </Button>
      )}
    </li>
  );
}

function CatalogLine({ c, best, busy, onOpen }: { c: CatalogRow; best: boolean; busy: boolean; onOpen: () => void }) {
  return (
    <li data-catalog={c.def.id} className={cx('flex items-start gap-2 rounded-lg border p-2', c.locked ? 'border-parchment-200 bg-parchment-100 opacity-70' : 'border-parchment-200 bg-white')}>
      <span className="text-2xl" aria-hidden>
        {c.locked ? '🔒' : c.def.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug">
          {c.def.label}
          {best && <Badge tone="moss" className="ml-1">conseillé</Badge>}
        </p>
        <p className="text-xs text-ink-soft">
          {c.locked ? `Acte ${c.def.act} · ` : ''}
          {euro2(c.rate)} / h · remboursée en ≈ {Math.round(c.paybackHours / 24)} j{c.def.model ? ` · comme ${c.def.model}` : ''}
        </p>
        {!c.locked && <p className="text-xs text-ink-soft">{c.def.summary}</p>}
      </div>
      {!c.locked && (
        <Button size="sm" variant="secondary" disabled={busy || c.blocked !== null} title={c.blocked ?? undefined} onClick={onOpen}>
          {eur(c.def.cost_eur)}
        </Button>
      )}
    </li>
  );
}

export function BusinessCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(1000);
  const bv = useMemo(() => businessView(data, data.me.id, now), [data, now]);
  const board = useMemo(() => businessBoard(data), [data]);
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const opening = bestOpening(bv);
  const upgrade = bestUpgrade(bv);

  async function run(action_code: string, params: Record<string, string> = {}) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code, params }),
      (res) => (res.ok ? res.narrative ?? 'C’est fait.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }

  const unlocked = bv.catalog.filter((c) => !c.locked);
  const locked = bv.catalog.filter((c) => c.locked);
  return (
    <div className="space-y-4" data-business-card>
      <DailyBonus busy={busy} onClaim={() => void run('claim_daily_bonus')} />
      {/* Coffre */}
      {bv.owned.length > 0 && (
        <section aria-label="Coffre" className={cx('rounded-xl border p-3', bv.vault.full ? 'border-ember-600 bg-ember-100' : 'border-gold-500/50 bg-gold-100/60')}>
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold">💰 Coffre · {bv.vault.name}</p>
            <p className="text-xs text-ink-soft">{euro2(bv.rate)} / h · ≈ {eur(bv.perDay)} / jour</p>
          </div>
          <p className="mt-1 font-serif text-3xl tabular-nums" data-vault>
            {euro2(bv.vault.amount)}
          </p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-parchment-200" aria-hidden>
            <div className={cx('h-full rounded-full', bv.vault.full ? 'bg-ember-600' : 'bg-gold-500')} style={{ width: `${Math.round(bv.vault.pct * 100)}%` }} />
          </div>
          <p className="mt-1 text-xs text-ink-soft">
            {bv.vault.full
              ? `Plein (${bv.vault.hours} h de recette) : vos entreprises ne gagnent plus rien jusqu’à la relève.`
              : bv.vault.fullAt
                ? `Plein dans ${countdown(bv.vault.fullAt.toISOString(), now)} (plafond ${euro2(bv.vault.cap)}, ${bv.vault.hours} h).`
                : 'Le coffre se remplit tout seul, même quand vous dormez.'}
          </p>
          <Button className="mt-2 w-full" size="lg" disabled={busy || bv.vault.amount < 0.01} onClick={() => void run('collect_business')}>
            Relever +{euro2(bv.vault.net)}
          </Button>
          <p className="mt-1 text-center text-[11px] text-ink-soft">{businessTaxPct(data.village)} % de taxe communale (votée) vont à la caisse du hameau.</p>
          {bv.vault.next && (
            <div className="mt-2 flex items-center gap-2 border-t border-parchment-300 pt-2">
              <p className="min-w-0 flex-1 text-xs">
                Agrandir : <strong>{bv.vault.next.name}</strong> ({bv.vault.next.hours} h){bv.vault.next.blocked && <span className="block text-ember-600">{bv.vault.next.blocked}</span>}
              </p>
              <Button size="sm" variant="secondary" disabled={busy || bv.vault.next.blocked !== null} onClick={() => void run('upgrade_vault')}>
                {eur(bv.vault.next.cost)}
              </Button>
            </div>
          )}
        </section>
      )}

      {/* Mes entreprises */}
      {bv.owned.length > 0 && (
        <section aria-label="Mes entreprises">
          <h3 className="mb-1 text-sm font-semibold">
            Mes entreprises <span className="font-normal text-ink-soft">· votre épargne : {eur(data.me.private_wealth_eur)}</span>
          </h3>
          <ul className="space-y-1.5">
            {bv.owned.map((o) => (
              <OwnedLine key={o.def.id} o={o} best={upgrade?.def.id === o.def.id} busy={busy} onUp={() => void run('upgrade_business', { business: o.def.id })} />
            ))}
          </ul>
          <p className="mt-1 text-xs text-ink-soft">Chaque niveau ajoute une part de recette ; aux niveaux {C.BUSINESS_MILESTONES.join(', ')}, elle double. Niveau {bv.maxLevel} au plus pendant cet Acte.</p>
        </section>
      )}

      {/* Ouvrir */}
      <section aria-label="Ouvrir une entreprise" className={cx(bv.owned.length > 0 && 'border-t border-parchment-200 pt-3')}>
        <h3 className="mb-1 text-sm font-semibold">{bv.owned.length === 0 ? 'Ouvrir votre première entreprise' : 'Ouvrir une autre entreprise'}</h3>
        {bv.owned.length === 0 && <p className="mb-2 text-xs text-ink-soft">Payée sur votre épargne ({eur(data.me.private_wealth_eur)}) ; elle remplit votre coffre chaque heure, même quand vous n’êtes pas là.</p>}
        <ul className="space-y-1.5">
          {unlocked.map((c) => (
            <CatalogLine key={c.def.id} c={c} best={opening?.def.id === c.def.id} busy={busy} onOpen={() => void run('open_business', { business: c.def.id })} />
          ))}
          {showAll && locked.map((c) => <CatalogLine key={c.def.id} c={c} best={false} busy={busy} onOpen={() => undefined} />)}
        </ul>
        {locked.length > 0 && (
          <button type="button" className="mt-1 text-xs font-semibold text-river-700 underline" onClick={() => setShowAll((x) => !x)}>
            {showAll ? 'Masquer les entreprises des Actes suivants' : `Voir les ${locked.length} entreprises des Actes suivants (revenus des vrais micro-États)`}
          </button>
        )}
      </section>

      {/* Intendant */}
      <section aria-label="Intendant" className="space-y-2 border-t border-parchment-200 pt-3">
        <h3 className="text-sm font-semibold">🧑‍💼 Intendant</h3>
        {!bv.steward.on ? (
          <>
            <p className="text-xs text-ink-soft">
              Chaque nuit à minuit : il relève votre coffre, ramasse votre champ et ressème la même culture, vend le grenier quand le cours est bon, et peut réinvestir vos gains. {C.STEWARD_HIRE_EUR} € puis {C.STEWARD_WEEKLY_EUR} € chaque lundi.
            </p>
            {bv.steward.hireBlocked && <p className="text-xs text-ember-600">{bv.steward.hireBlocked}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" disabled={busy || bv.steward.hireBlocked !== null} onClick={() => void run('hire_steward', { reinvest: 'off' })}>
                Embaucher
              </Button>
              <Button size="sm" variant="secondary" disabled={busy || bv.steward.hireBlocked !== null} onClick={() => void run('hire_steward', { reinvest: 'on' })}>
                Embaucher + réinvestir
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs text-ink-soft">
              En poste : relève, récolte, ressème et vend chaque nuit ; {C.STEWARD_WEEKLY_EUR} € chaque lundi. {bv.steward.reinvest ? `Il réinvestit vos gains (en vous laissant ${C.STEWARD_RESERVE_EUR} €).` : 'Il garde vos gains sans les réinvestir.'}
            </p>
            {bv.steward.last && (
              <p className="rounded-lg bg-moss-100/60 px-2 py-1 text-xs" data-steward-last>
                Cette nuit : {[bv.steward.last.collected > 0 && `coffre +${euro2(bv.steward.last.collected)}`, bv.steward.last.harvested > 0 && `${bv.steward.last.harvested} parcelle(s) ramassée(s)`, (bv.steward.last.lost ?? 0) > 0 && `${bv.steward.last.lost} fanée(s), trop tard`, bv.steward.last.replanted > 0 && `${bv.steward.last.replanted} ressemée(s)`, bv.steward.last.sold > 0 && `grenier vendu +${euro2(bv.steward.last.sold)}`, bv.steward.last.upgraded && `réinvesti : ${bv.steward.last.upgraded}`].filter(Boolean).join(' · ') || 'rien à faire.'}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void run('set_steward_reinvest', { on: bv.steward.reinvest ? 'off' : 'on' })}>
                {bv.steward.reinvest ? 'Ne plus réinvestir' : 'Réinvestir mes gains'}
              </Button>
              <ConfirmButton size="sm" variant="ghost" disabled={busy} confirmLabel="Le renvoyer ?" onConfirm={() => void run('dismiss_steward')}>
                Renvoyer
              </ConfirmButton>
            </div>
          </>
        )}
      </section>

      {board.length > 0 && (
        <section aria-label="Les entrepreneurs du hameau" className="border-t border-parchment-200 pt-3">
          <h3 className="mb-1 text-sm font-semibold">Les entrepreneurs du hameau</h3>
          <ol className="space-y-0.5 text-sm">
            {board.slice(0, 5).map((r, i) => (
              <li key={r.player_id} className={cx('flex justify-between', r.player_id === data.me.id && 'font-semibold')}>
                <span>
                  {i + 1}. {r.emoji} {r.name} <span className="text-xs text-ink-soft">· {r.count} entreprise{r.count > 1 ? 's' : ''}{r.best ? ` dont ${r.best.icon}` : ''}</span>
                </span>
                <span className="tabular-nums">{euro2(r.rate)} / h</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

/** Prime du jour (V7.0) : un gros bouton, la série de jours d'affilée et la prime de demain. */
function DailyBonus({ busy, onClaim }: { busy: boolean; onClaim: () => void }) {
  const data = useData();
  const now = useNow(60_000);
  const q = dailyBonusQuote(data.village as never, data.me.id, dayKey(now));
  return (
    <div data-daily-bonus className={cx('rounded-xl border p-3', q.claimed ? 'border-parchment-200 bg-parchment-50' : 'border-gold-500 bg-gold-100 ring-2 ring-gold-500/50')}>
      <div className="flex items-center gap-3">
        <span className={cx('text-3xl', !q.claimed && 'map-pulse')} aria-hidden>
          🎁
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">{q.claimed ? `Prime touchée : +${eur(q.eur)}` : `Prime du jour : +${eur(q.eur)}`}</p>
          <p className="text-xs text-ink-soft">
            Série : {'🔥'.repeat(Math.min(q.streak, C.DAILY_BONUS_MAX_STREAK))} {q.streak} jour{q.streak > 1 ? 's' : ''} · demain {eur(q.tomorrowEur)} si vous revenez
          </p>
        </div>
        {!q.claimed && (
          <Button size="sm" disabled={busy} onClick={onClaim}>
            Toucher
          </Button>
        )}
      </div>
    </div>
  );
}
