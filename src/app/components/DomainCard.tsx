/**
 * Mon domaine (V6.5) : le champ privé (parcelles à minuteur réel), le grenier, l'amélioration du
 * champ et la maison. Onglet Économie (carte unique) ; la fiche `DomainSheet` l'ouvre aussi depuis
 * la carte du hameau (votre champ, ou en lecture celui d'un autre joueur).
 */
import { useMemo, useState } from 'react';
import { constants as C } from '../engine.ts';
import { countdown, eur, num } from '../lib/format.ts';
import { guestView, housePerks } from '../lib/services.ts';
import { bestCrop, domainBoard, domainView, giftText, hoursText, ofName, sowPlanText, sowQuote, type DomainView, type PlotView, type SowAssignment } from '../lib/domain.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, ConfirmButton, Sheet, cx } from './ui.tsx';

const TONE: Record<PlotView['tone'], string> = {
  empty: 'border-dashed border-parchment-300 bg-parchment-50',
  growing: 'border-moss-500/30 bg-moss-100/50',
  ready: 'border-gold-500 bg-gold-100 ring-2 ring-gold-500/60',
  spoiling: 'border-ember-600 bg-ember-100 ring-2 ring-ember-600/50',
  lost: 'border-parchment-300 bg-parchment-200 opacity-70',
};

function Plot({ p, onTap }: { p: PlotView; onTap?: () => void }) {
  const pct = p.state ? Math.round(p.state.progress * 100) : 0;
  return (
    <button
      type="button"
      data-plot={p.index}
      data-tone={p.tone}
      onClick={onTap}
      disabled={!onTap}
      className={cx('flex min-h-[76px] flex-col items-center justify-center rounded-xl border p-1.5 text-center', TONE[p.tone], p.tone === 'ready' && 'map-pulse')}
    >
      <span className="text-2xl leading-none" aria-hidden>
        {p.crop ? (p.tone === 'lost' ? '🥀' : p.crop.icon) : '➕'}
      </span>
      {p.tone === 'growing' && (
        <span className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-parchment-200" aria-hidden>
          <span className="block h-full rounded-full bg-moss-500" style={{ width: `${pct}%` }} />
        </span>
      )}
      <span className="mt-1 text-[11px] font-semibold leading-tight text-ink">{p.tone === 'growing' ? p.label.replace('Prêt dans ', '') : p.tone === 'empty' ? 'Semer' : p.tone === 'ready' ? 'Récolte !' : p.tone === 'spoiling' ? 'S’abîme !' : 'Fané'}</span>
    </button>
  );
}

/**
 * Semis parcelle par parcelle (V8.7) : on choisit une culture (le « pinceau »), puis on touche les parcelles
 * libres pour la leur donner ; « Toutes les libres » / « Vider » font la sélection groupée.
 */
function SowPicker({ dv, busy, focus, onSow }: { dv: DomainView; busy: boolean; focus: number | null; onSow: (plan: string) => void }) {
  const data = useData();
  const best = bestCrop(dv);
  const freePlots = useMemo(() => dv.plots.filter((p) => p.tone === 'empty').map((p) => p.index), [dv.plots]);
  const [brush, setBrush] = useState<string>(best?.def.id ?? dv.crops[0]!.def.id);
  const [assign, setAssign] = useState<SowAssignment>(() => {
    const first = best?.def.id;
    if (!first) return {};
    return Object.fromEntries((focus !== null && freePlots.includes(focus) ? [focus] : freePlots).map((i) => [i, first]));
  });
  const quote = useMemo(() => sowQuote(data, assign), [data, assign]);
  const tap = (i: number) =>
    setAssign((a) => {
      const next = { ...a };
      if (next[i] === brush) delete next[i];
      else next[i] = brush;
      return next;
    });
  const fillAll = () => setAssign(Object.fromEntries(freePlots.map((i) => [i, brush])));
  const fillRest = () => setAssign((a) => ({ ...a, ...Object.fromEntries(freePlots.filter((i) => a[i] === undefined).map((i) => [i, brush])) }));
  const cropOf = (id: string | undefined) => dv.crops.find((c) => c.def.id === id);
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">1. Choisissez une culture. 2. Touchez les parcelles où la semer (retouchez pour retirer). Recommencez avec une autre culture : chaque parcelle peut avoir la sienne.</p>
      <ul className="space-y-1.5" aria-label="Cultures">
        {dv.crops.map((c) => {
          const n = quote.byCrop.find((x) => x.def.id === c.def.id)?.plots ?? 0;
          const on = brush === c.def.id;
          return (
            <li key={c.def.id}>
              <button
                type="button"
                data-crop={c.def.id}
                aria-pressed={on}
                disabled={c.blocked !== null}
                onClick={() => setBrush(c.def.id)}
                className={cx('flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left', on ? 'border-moss-500 bg-moss-100 ring-2 ring-moss-500/50' : 'border-parchment-200 bg-white', c.blocked !== null && 'opacity-50')}
              >
                <span className="text-xl" aria-hidden>
                  {c.def.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-snug">
                    {c.def.label} <span className="font-normal text-ink-soft">· {hoursText(c.hours)}</span>
                    {best?.def.id === c.def.id && <Badge tone="moss" className="ml-1">conseillé</Badge>}
                  </span>
                  <span className="block text-xs text-ink-soft">{c.blocked ?? `${c.units} ${c.def.unit} ≈ ${eur(c.value, true)} par parcelle · graines ${c.def.seed_eur ? eur(c.def.seed_eur) : 'gratuites'}`}</span>
                </span>
                {n > 0 && <Badge tone="moss">×{n}</Badge>}
              </button>
            </li>
          );
        })}
      </ul>

      <div>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
          <h4 className="text-sm font-semibold">Vos parcelles libres</h4>
          <div className="flex gap-1">
            <Button size="sm" variant="secondary" onClick={fillAll} disabled={freePlots.length === 0}>
              Toutes → {cropOf(brush)?.def.icon}
            </Button>
            <Button size="sm" variant="secondary" onClick={fillRest} disabled={freePlots.every((i) => assign[i] !== undefined)}>
              Le reste → {cropOf(brush)?.def.icon}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setAssign({})} disabled={quote.count === 0}>
              Vider
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {dv.plots.map((p) => {
            const free = p.tone === 'empty';
            const picked = cropOf(assign[p.index]);
            return (
              <button
                key={p.index}
                type="button"
                data-sow-plot={p.index}
                data-sow-crop={assign[p.index] ?? ''}
                disabled={!free}
                aria-pressed={!!picked}
                onClick={() => tap(p.index)}
                className={cx('flex min-h-[64px] flex-col items-center justify-center rounded-xl border p-1 text-center', picked ? 'border-moss-500 bg-moss-100 ring-2 ring-moss-500/50' : free ? 'border-dashed border-parchment-300 bg-parchment-50' : 'border-parchment-200 bg-parchment-200 opacity-50')}
              >
                <span className="text-xl leading-none" aria-hidden>
                  {picked ? picked.def.icon : free ? '➕' : (p.crop?.icon ?? '🌱')}
                </span>
                <span className="mt-0.5 text-[11px] font-semibold leading-tight text-ink">n° {p.index + 1}{!free ? ' · occupée' : picked ? '' : ' · libre'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {quote.blocked && quote.count > 0 && <p className="text-xs text-ember-600">{quote.blocked}</p>}
      <Button className="w-full" disabled={busy || quote.count === 0 || quote.blocked !== null} onClick={() => onSow(sowPlanText(assign))}>
        🌱 Semer {quote.count} parcelle{quote.count > 1 ? 's' : ''}
        {quote.count > 0 ? ` · graines ${quote.cost > 0 ? eur(quote.cost) : 'gratuites'}` : ''}
      </Button>
    </div>
  );
}

export function DomainCard({ playerId }: { playerId?: string }) {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(1000);
  const id = playerId ?? data.me.id;
  const mine = id === data.me.id;
  const dv = useMemo(() => domainView(data, id, now), [data, id, now]);
  const board = useMemo(() => domainBoard(data), [data]);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  /** Parcelle touchée pour ouvrir le semis (ne sème qu'elle au départ). */
  const [focus, setFocus] = useState<number | null>(null);
  const openSow = (plot: number | null) => {
    setFocus(plot);
    setPicking(true);
  };
  const owner = data.players.find((p) => p.id === id);

  async function run(action_code: string, params: Record<string, string> = {}, target_player_id?: string) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code, params, ...(target_player_id ? { target_player_id } : {}) }),
      (res) => (res.ok ? res.narrative ?? 'C’est fait.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
    return r?.ok ?? false;
  }

  const house = dv.house.def;
  const next = dv.house.next;
  return (
    <div className="space-y-4" data-domain={id}>
      <div className="flex items-center gap-3">
        <span className="text-4xl" aria-hidden>
          {house?.icon ?? '🌾'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-lg leading-tight">{mine ? 'Votre domaine' : `Domaine ${ofName(owner?.display_name ?? '?')}`}</p>
          <p className="text-xs text-ink-soft">
            {house ? house.name : 'Pas encore de maison'} · champ niveau {dv.field.level} ({dv.field.name}) · ⭐ prestige {dv.prestige}
          </p>
        </div>
      </div>
      <p className="rounded-lg bg-river-100/60 px-2 py-1 text-xs text-ink">☁️ {dv.weather.label}</p>

      {/* Champ */}
      <section aria-label="Champ">
        <div className="mb-1 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold">
            Champ · {dv.domain.plots} parcelle{dv.domain.plots > 1 ? 's' : ''}
          </h3>
          <span className="text-xs text-ink-soft">récolte ×{num(dv.field.factor)}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {dv.plots.map((p) => (
            <Plot key={p.index} p={p} onTap={mine ? () => (p.tone === 'empty' ? openSow(p.index) : p.tone !== 'growing' ? void run('harvest_field') : undefined) : undefined} />
          ))}
        </div>
        {mine && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button disabled={busy || (dv.ready === 0 && dv.lost === 0)} onClick={() => void run('harvest_field')} variant={dv.ready > 0 ? 'primary' : 'secondary'}>
              🧺 Ramasser{dv.ready > 0 ? ` (${dv.ready})` : ''}
            </Button>
            <Button disabled={busy || dv.free === 0} variant="secondary" onClick={() => openSow(null)}>
              🌱 Semer{dv.free > 0 ? ` (${dv.free})` : ''}
            </Button>
          </div>
        )}
        {dv.nextReadyAt && dv.ready === 0 && <p className="mt-1 text-xs text-ink-soft">Prochaine récolte dans {countdown(dv.nextReadyAt.toISOString(), now)}.</p>}
        {mine && dv.harvest.overflow > 0 && <p className="mt-1 text-xs text-ember-600">Grenier trop petit : {dv.harvest.overflow} unités seraient perdues. Vendez d’abord, ou agrandissez la maison.</p>}
      </section>

      {/* Grenier */}
      <section aria-label="Grenier" className="border-t border-parchment-200 pt-3">
        <div className="mb-1 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold">Grenier</h3>
          <span className={cx('text-xs', dv.granaryUsed >= dv.granaryCap ? 'font-semibold text-ember-600' : 'text-ink-soft')}>
            {num(dv.granaryUsed)} / {num(dv.granaryCap)}
          </span>
        </div>
        {dv.granary.length === 0 ? (
          <p className="text-xs text-ink-soft">Vide. Ramassez vos récoltes pour le remplir.</p>
        ) : (
          <p className="text-sm">
            {dv.granary.map((g) => (
              <span key={g.def.id} className="mr-3 inline-block">
                {g.def.icon} {num(g.units)} {g.def.unit}
              </span>
            ))}
          </p>
        )}
        {mine && dv.sale.units > 0 && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button disabled={busy} onClick={() => void run('sell_produce', { crop: 'all' })}>
              💶 Tout vendre +{eur(dv.sale.net)}
            </Button>
            <Button disabled={busy} variant="secondary" onClick={() => void run('give_produce', { crop: 'all' })}>
              🤝 Donner au hameau
            </Button>
          </div>
        )}
        {mine && dv.sale.units > 0 && (
          <p className="mt-1 text-xs text-ink-soft">
            Cours du jour : <strong className={dv.saleFactor >= 1 ? 'text-moss-700' : 'text-ember-600'}>×{dv.saleFactor.toFixed(2).replace('.', ',')}</strong> (±15 %, samedi +30 %). Vente : {C.DOMAIN_SALE_TAX_PCT} % de taxe à la caisse ({eur(dv.sale.tax, true)}). Don : {giftText(dv.gift).toLowerCase()}
          </p>
        )}
      </section>

      {/* Avantages de la maison (V7.0) */}
      {mine && <HousePerks level={dv.domain.house_level} busy={busy} onInvite={(pid) => void run('invite_guest', {}, pid)} />}

      {/* Améliorations */}
      {mine && (
        <section aria-label="Améliorer" className="space-y-2 border-t border-parchment-200 pt-3">
          <h3 className="text-sm font-semibold">Améliorer <span className="font-normal text-ink-soft">· votre épargne : {eur(data.me.private_wealth_eur)}</span></h3>
          <UpgradeRow
            icon="🚜"
            title={dv.field.next ? `Champ niveau ${dv.field.next.level} : ${dv.field.next.name}` : 'Champ au niveau maximal'}
            detail={dv.field.next ? `Récolte ×${String(C.DOMAIN_YIELD_GROWTH).replace('.', ',')}${dv.field.next.level === C.DOMAIN_GREENHOUSE_LEVEL ? ' ; la serre ignore le froid et la neige' : ''}.` : null}
            cost={dv.field.next?.cost ?? null}
            blocked={dv.field.next ? dv.field.next.blocked : 'Maximum atteint.'}
            busy={busy}
            onBuy={() => void run('upgrade_field')}
          />
          <UpgradeRow
            icon="📐"
            title={`Parcelle n° ${dv.domain.plots + 1}`}
            detail={`${dv.domain.plots} / ${dv.expand.max} pour cet Acte.`}
            cost={dv.domain.plots < dv.expand.max ? dv.expand.cost : null}
            blocked={dv.expand.blocked}
            busy={busy}
            onBuy={() => void run('expand_field')}
          />
          <div className={cx('rounded-lg border p-2', next && !next.blocked ? 'border-moss-500/40 bg-moss-100/40' : 'border-parchment-200')}>
            <div className="flex items-start gap-2">
              <span className="text-2xl" aria-hidden>
                {next?.icon ?? '🏰'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug">{next ? `${house ? 'Agrandir en' : 'Construire'} ${next.name.toLowerCase()}` : 'Votre maison est un palais'}</p>
                {next && (
                  <p className="text-xs text-ink-soft">
                    Grenier {num(next.storage)}{next.rooms ? ` · ${next.rooms} chambre${next.rooms > 1 ? 's' : ''} louée${next.rooms > 1 ? 's' : ''} (${next.room_eur} €/nuit)` : ''} · confort {next.comfort} · prestige {next.prestige} · 1 ⚡
                  </p>
                )}
                {next?.blocked && <p className="text-xs text-ember-600">{next.blocked}</p>}
              </div>
              {next && (
                <ConfirmButton size="sm" variant="primary" disabled={busy || next.blocked !== null || data.me.action_points < 1} confirmLabel={`${eur(next.cost_eur)} ?`} onConfirm={() => void run('build_house')}>
                  {eur(next.cost_eur)}
                </ConfirmButton>
              )}
            </div>
          </div>
          {house && house.rooms > 0 && (
            <p className="text-xs text-ink-soft">
              Cette nuit : ≈ {eur(dv.rentTonight.rent)} de loyers ({dv.rentTonight.occupied}/{dv.rentTonight.rooms} chambres{dv.rentTonight.weekend ? ', tarif du week-end' : ''}) · déjà touché {eur(dv.domain.rent_total_eur ?? 0)}.
            </p>
          )}
        </section>
      )}

      {/* Les plus beaux domaines */}
      <section aria-label="Les plus beaux domaines" className="border-t border-parchment-200 pt-3">
        <h3 className="mb-1 text-sm font-semibold">Les plus beaux domaines</h3>
        <ol className="space-y-0.5 text-sm">
          {board.slice(0, 7).map((b, i) => (
            <li key={b.player_id} className={cx('flex justify-between', b.player_id === id && 'font-semibold')}>
              <span>
                {i + 1}. {b.emoji} {b.name} <span className="text-xs text-ink-soft">{b.house ? `${b.house.icon} ${b.house.name}` : 'sans maison'} · {b.plots} parcelles</span>
              </span>
              <span className="tabular-nums">⭐ {b.prestige}</span>
            </li>
          ))}
        </ol>
      </section>

      {mine && (
        <Sheet open={picking} onClose={() => setPicking(false)} title={`Semer (${dv.free} parcelle${dv.free > 1 ? 's' : ''} libre${dv.free > 1 ? 's' : ''})`}>
          <SowPicker
            key={focus ?? 'all'}
            dv={dv}
            busy={busy}
            focus={focus}
            onSow={(plan) =>
              void run('plant_crop', { plan }).then((ok) => {
                if (ok) setPicking(false);
              })
            }
          />
        </Sheet>
      )}
    </div>
  );
}

/** Avantages personnels de la maison (V7.0) et chambre d'ami. */
function HousePerks({ level, busy, onInvite }: { level: number; busy: boolean; onInvite: (playerId: string) => void }) {
  const data = useData();
  const now = useNow(60_000);
  const perks = housePerks(level);
  const guest = useMemo(() => guestView(data, now), [data, now]);
  return (
    <section aria-label="Avantages de la maison" className="border-t border-parchment-200 pt-3">
      <h3 className="mb-1 text-sm font-semibold">Avantages de la maison</h3>
      <ul className="space-y-0.5 text-sm">
        {perks.map((p) => (
          <li key={p.icon} className={cx('flex gap-2', !p.on && 'text-ink-soft opacity-70')}>
            <span aria-hidden>{p.on ? p.icon : '🔒'}</span>
            <span>{p.label}</span>
          </li>
        ))}
      </ul>
      {guest.available && (
        <div className="mt-2 rounded-lg border border-river-600/30 bg-river-100/50 p-2" data-guest-room>
          {guest.tonight ? (
            <p className="text-sm">🛏️ Ce soir, {guest.tonight.name} dort dans votre chambre d’ami.</p>
          ) : (
            <>
              <p className="mb-1 text-sm font-semibold">🛏️ Inviter quelqu’un ce soir (sans énergie)</p>
              <div className="flex flex-wrap gap-1">
                {guest.options.map((o) => (
                  <Button key={o.id} size="sm" variant="secondary" disabled={busy || o.blocked !== null} title={o.blocked ?? undefined} onClick={() => onInvite(o.id)}>
                    {o.emoji} {o.name}
                  </Button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function UpgradeRow({ icon, title, detail, cost, blocked, busy, onBuy }: { icon: string; title: string; detail: string | null; cost: number | null; blocked: string | null; busy: boolean; onBuy: () => void }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-parchment-200 p-2">
      <span className="text-2xl" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug">{title}</p>
        {detail && <p className="text-xs text-ink-soft">{detail}</p>}
        {blocked && cost !== null && <p className="text-xs text-ember-600">{blocked}</p>}
      </div>
      {cost !== null && (
        <Button size="sm" disabled={busy || blocked !== null} onClick={onBuy}>
          {eur(cost)}
        </Button>
      )}
    </div>
  );
}

/** Fenêtre ouverte depuis la carte du hameau (champ d'un joueur). */
export function DomainSheet({ playerId, onClose }: { playerId: string | null; onClose: () => void }) {
  const data = useData();
  const owner = data.players.find((p) => p.id === playerId);
  return (
    <Sheet open={playerId !== null} onClose={onClose} title={playerId === data.me.id ? '🏡 Mon domaine' : `🏡 Domaine ${ofName(owner?.display_name ?? '?')}`}>
      {playerId && <DomainCard playerId={playerId} />}
    </Sheet>
  );
}
