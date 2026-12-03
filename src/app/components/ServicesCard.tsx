/**
 * Services entre joueurs (V7.0) : le marché des services (acheter sur son épargne), les services
 * vendus à rendre, ceux qu'on attend, les notes à donner, ses propres offres et sa réputation.
 * Onglet Économie (carte unique).
 */
import { useMemo, useState } from 'react';
import { constants as C } from '../engine.ts';
import { eur } from '../lib/format.ts';
import { providerNet, servicesView, starsText, type ContractRow, type OfferRow } from '../lib/services.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, ConfirmButton, cx } from './ui.tsx';

const euro2 = (n: number) => `${n.toFixed(2).replace('.', ',')} €`;

function OfferLine({ o, busy, onBuy }: { o: OfferRow; busy: boolean; onBuy: () => void }) {
  return (
    <li data-offer={o.offer.id} className="flex items-start gap-2 rounded-lg border border-parchment-200 bg-white p-2">
      <span className="text-2xl" aria-hidden>
        {o.def.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug">
          {o.def.label} <span className="font-normal text-ink-soft">· {o.provider.emoji} {o.provider.name}</span>
          {o.expert && <Badge tone="moss" className="ml-1">métier</Badge>}
        </p>
        <p className="text-xs text-ink-soft">{o.def.effect}</p>
        <p className="text-xs text-wood-700">{starsText(o.rating.average, o.rating.count)}{o.rating.missed > 0 ? ` · ${o.rating.missed} manqué${o.rating.missed > 1 ? 's' : ''}` : ''}</p>
        {o.blocked && <p className="text-xs text-ember-600">{o.blocked}</p>}
      </div>
      <ConfirmButton size="sm" variant="primary" disabled={busy || o.blocked !== null} confirmLabel={`${eur(o.offer.price_eur)} ?`} onConfirm={onBuy}>
        {eur(o.offer.price_eur)}
      </ConfirmButton>
    </li>
  );
}

function DeliverLine({ c, busy, energy, onDo }: { c: ContractRow; busy: boolean; energy: number; onDo: () => void }) {
  return (
    <li data-contract={c.contract.id} className={cx('flex items-start gap-2 rounded-lg border p-2', c.hoursLeft <= 12 ? 'border-ember-600/50 bg-ember-100/50' : 'border-gold-500/50 bg-gold-100/50')}>
      <span className="text-2xl" aria-hidden>
        {c.def.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug">
          {c.def.label} pour {c.other.emoji} {c.other.name}
        </p>
        <p className="text-xs text-ink-soft">
          +{euro2(providerNet(c.contract.price_eur))} pour vous · encore {c.hoursLeft} h, sinon remboursé
        </p>
        {c.blocked && <p className="text-xs text-ember-600">{c.blocked}</p>}
      </div>
      <Button size="sm" disabled={busy || c.blocked !== null || energy < 1} onClick={onDo}>
        Rendre · 1 ⚡
      </Button>
    </li>
  );
}

export function ServicesCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(30_000);
  const sv = useMemo(() => servicesView(data, now), [data, now]);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<string>('');
  const chosen = sv.canOffer.find((c) => c.def.id === kind) ?? sv.canOffer.find((c) => !c.blocked) ?? null;
  const [price, setPrice] = useState<string>('');
  const priceValue = price === '' ? chosen?.def.suggested_eur ?? 10 : Number(price.replace(',', '.'));

  async function run(action_code: string, params: Record<string, string | number>) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code, params }),
      (res) => (res.ok ? res.narrative ?? 'C’est fait.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
    return r?.ok ?? false;
  }

  const mr = sv.myRating;
  return (
    <div className="space-y-4" data-services>
      <p className="text-sm text-ink-soft">
        Vendez vos talents aux autres joueurs, achetez les leurs sur votre épargne. Le prix est payé d’avance et versé quand le service est rendu ({C.SERVICE_TAX_PCT} % de taxe communale) ; sans service sous {C.SERVICE_DUE_HOURS} h, l’acheteur est remboursé.
      </p>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg bg-parchment-100 p-2">
          <p className="text-xs text-ink-soft">Votre réputation</p>
          <p className="text-sm font-semibold text-wood-700">{mr.average === null ? '—' : `★ ${String(mr.average).replace('.', ',')}`}</p>
          <p className="text-[11px] text-ink-soft">{mr.done} rendu{mr.done > 1 ? 's' : ''} · {eur(mr.earned_eur)} gagnés</p>
        </div>
        <div className="rounded-lg bg-parchment-100 p-2">
          <p className="text-xs text-ink-soft">Services cette semaine</p>
          <p className="text-sm font-semibold">{eur(sv.weekEur)}</p>
          <p className="text-[11px] text-ink-soft">compté dans le PIB</p>
        </div>
      </div>

      {sv.toDeliver.length > 0 && (
        <section aria-label="À rendre">
          <h3 className="mb-1 text-sm font-semibold">À rendre ({sv.toDeliver.length})</h3>
          <ul className="space-y-1.5">
            {sv.toDeliver.map((c) => (
              <DeliverLine key={c.contract.id} c={c} busy={busy} energy={data.me.action_points} onDo={() => void run('perform_service', { contract: c.contract.id })} />
            ))}
          </ul>
        </section>
      )}

      {sv.toRate.length > 0 && (
        <section aria-label="À noter">
          <h3 className="mb-1 text-sm font-semibold">À noter</h3>
          <ul className="space-y-1.5">
            {sv.toRate.map((c) => (
              <li key={c.contract.id} data-rate={c.contract.id} className="rounded-lg border border-parchment-200 bg-white p-2">
                <p className="text-sm">
                  {c.def.icon} {c.def.label} de {c.other.name}
                </p>
                <div className="mt-1 flex gap-1" role="group" aria-label="Étoiles">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" disabled={busy} aria-label={`${n} étoile${n > 1 ? 's' : ''}`} className="min-h-[40px] flex-1 rounded-lg border border-gold-500/40 bg-gold-100/50 text-lg" onClick={() => void run('rate_service', { contract: c.contract.id, stars: n })}>
                      {'★'.repeat(n)}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sv.waiting.length > 0 && (
        <section aria-label="En attente">
          <h3 className="mb-1 text-sm font-semibold">Vous attendez</h3>
          <ul className="space-y-1 text-sm">
            {sv.waiting.map((c) => (
              <li key={c.contract.id}>
                {c.def.icon} {c.def.label} de {c.other.name} <span className="text-xs text-ink-soft">· {c.contract.price_eur} € payés · remboursé dans {c.hoursLeft} h sinon</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Le marché des services" className="border-t border-parchment-200 pt-3">
        <h3 className="mb-1 text-sm font-semibold">
          Le marché des services <span className="font-normal text-ink-soft">· votre épargne : {eur(data.me.private_wealth_eur)}</span>
        </h3>
        {sv.market.length === 0 ? (
          <p className="text-xs text-ink-soft">Personne ne propose encore de service. Soyez le premier !</p>
        ) : (
          <ul className="space-y-1.5">
            {sv.market.map((o) => (
              <OfferLine key={o.offer.id} o={o} busy={busy} onBuy={() => void run('buy_service', { offer: o.offer.id })} />
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Mes offres" className="space-y-2 border-t border-parchment-200 pt-3">
        <h3 className="text-sm font-semibold">
          Mes offres <span className="font-normal text-ink-soft">· {sv.mine.length} / {C.SERVICE_MAX_OFFERS}</span>
        </h3>
        {sv.mine.map((o) => (
          <div key={o.offer.id} data-my-offer={o.offer.id} className="flex items-center gap-2 rounded-lg border border-parchment-200 p-2">
            <span className="text-xl" aria-hidden>
              {o.def.icon}
            </span>
            <p className="min-w-0 flex-1 text-sm">
              {o.def.label} · {eur(o.offer.price_eur)} <span className="text-xs text-ink-soft">· {o.offer.sold} vendu{o.offer.sold > 1 ? 's' : ''}</span>
            </p>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => void run('withdraw_service', { offer: o.offer.id })}>
              Retirer
            </Button>
          </div>
        ))}
        {sv.mine.length < C.SERVICE_MAX_OFFERS && chosen && (
          <div className="rounded-lg border border-moss-500/40 bg-moss-100/40 p-2">
            <p className="mb-1 text-sm font-semibold">Proposer un service</p>
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Service">
              {sv.canOffer.map((c) => (
                <button
                  key={c.def.id}
                  type="button"
                  role="radio"
                  aria-checked={chosen.def.id === c.def.id}
                  disabled={c.blocked !== null}
                  onClick={() => {
                    setKind(c.def.id);
                    setPrice('');
                  }}
                  className={cx('min-h-[36px] rounded-full border px-2.5 text-xs', chosen.def.id === c.def.id ? 'border-moss-600 bg-moss-600 text-white' : 'border-parchment-300 bg-white')}
                >
                  {c.def.icon} {c.def.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-ink-soft">{chosen.def.effect}</p>
            <div className="mt-2 flex items-center gap-2">
              <label className="text-sm" htmlFor="service-price">
                Prix
              </label>
              <input
                id="service-price"
                type="number"
                inputMode="decimal"
                min={C.SERVICE_PRICE_MIN_EUR}
                max={C.SERVICE_PRICE_MAX_EUR}
                value={price === '' ? String(chosen.def.suggested_eur) : price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-20 rounded-lg border border-parchment-300 px-2 py-1.5 text-sm"
              />
              <span className="text-xs text-ink-soft">€ · vous touchez {euro2(providerNet(Number.isFinite(priceValue) ? priceValue : 0))}</span>
            </div>
            <Button className="mt-2 w-full" disabled={busy || !(priceValue > 0)} onClick={() => void run('offer_service', { kind: chosen.def.id, price: priceValue }).then((ok) => ok && setPrice(''))}>
              Publier l’offre
            </Button>
          </div>
        )}
      </section>

      {sv.reviews.length > 0 && (
        <section aria-label="Avis reçus" className="border-t border-parchment-200 pt-3">
          <h3 className="mb-1 text-sm font-semibold">Avis reçus</h3>
          <ul className="space-y-1 text-sm">
            {sv.reviews.map((r, i) => (
              <li key={i}>
                <span className="text-wood-700">{'★'.repeat(r.stars)}</span> {r.def.label} — {r.from}
                {r.text && <span className="text-ink-soft"> : « {r.text} »</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
