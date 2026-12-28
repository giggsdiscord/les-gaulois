/**
 * Onglet Économie (V6.3), en 3 sous-onglets depuis la V8.9 : « Village » (caisse, marché,
 * installations, fonds souverain), « Moi » (domaine, entreprises, services) et « Monde » (PIB & rang
 * mondial, armée et conquêtes depuis la V9.0). Un seul pli ouvert par défaut par sous-onglet. Les fournisseurs et les registres (ex-Trésor) s'ouvrent depuis
 * le menu du compte (#/compte/fournisseurs, #/compte/registre).
 */
import { useMemo, useState } from 'react';
import { CATALOG, constants, getAction, purchaseCost, type CatalogItem, type VillageState } from '../engine.ts';
import { ActionSheet } from '../components/ActionSheet.tsx';
import { ArmyCard } from '../components/ArmyCard.tsx';
import { ConquestCard } from '../components/ConquestCard.tsx';
import { BusinessCard } from '../components/BusinessCard.tsx';
import { CommonsCard } from '../components/CommonsCard.tsx';
import { DomainCard } from '../components/DomainCard.tsx';
import { FundCard } from '../components/FundCard.tsx';
import { GdpCard } from '../components/GdpCard.tsx';
import { IncomeCard } from '../components/IncomeCard.tsx';
import { ServicesCard } from '../components/ServicesCard.tsx';
import { Badge, Button, Card, Empty, Fold, Gauge, SectionTitle, Segmented, Stat, cx } from '../components/ui.tsx';
import { eur, num, dateTime } from '../lib/format.ts';
import { ACCOUNT_LABEL } from '../lib/labels.ts';
import { playerName } from '../lib/game.ts';
import { domainView } from '../lib/domain.ts';
import { businessView, sellAllPreview } from '../lib/business.ts';
import { armyView } from '../lib/army.ts';
import { conquestView } from '../lib/conquest.ts';
import { commonsView } from '../lib/commons.ts';
import { fundView } from '../lib/funds.ts';
import { gdpSummary, gdpView } from '../lib/gdp.ts';
import { incomeView } from '../lib/income.ts';
import { marketBoard, unitLabel } from '../lib/market.ts';
import { ECO_TABS, ecoTabOfParam, type EcoTab } from '../lib/navigation.ts';
import { navigate, useRoute } from '../lib/router.ts';
import { servicesView } from '../lib/services.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';

/** Marché d'Organyà : un lot par produit au prix du jour, « Vendre » ouvre l'action pré-remplie. */
function MarketCard() {
  const data = useData();
  const now = useNow(60_000);
  const board = useMemo(() => marketBoard(data.village, now), [data.village, now]);
  const [item, setItem] = useState<string | null>(null);
  const def = getAction('market_sale');
  const { api, perform, toast } = useGame();
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => sellAllPreview(data, now), [data, now]);
  async function sellAll() {
    setBusy(true);
    const r = await perform(() => api.action({ action_code: 'market_sell_all' }), (res) => (res.ok ? res.narrative ?? 'Tout est vendu.' : undefined));
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }
  return (
    <div className="space-y-2">
      {all.quotes.length > 0 && (
        <div className="rounded-xl border border-gold-500/50 bg-gold-100/60 p-2" data-sell-all>
          <Button className="w-full" disabled={busy} onClick={() => void sellAll()}>
            Tout vendre +{eur(all.total)}
          </Button>
          <p className="mt-1 text-xs text-ink-soft">
            {all.text}. Le hameau garde {all.keepRations} rations ({constants.MARKET_SELL_ALL_FOOD_DAYS} jours) et {constants.MARKET_SELL_ALL_KEEP.wood} stères.
          </p>
        </div>
      )}
      <p className="text-sm text-ink-soft">
        Vendez les surplus du hameau : un lot à la fois, au prix du jour{board.saturday ? ' — c’est samedi, jour de marché : +30 % !' : ' (samedi : +30 %)'}. Le marché sature au fil de la semaine.
      </p>
      <ul className="divide-y divide-parchment-200 rounded-xl border border-parchment-200 bg-white">
        {board.rows.map((r) => (
          <li key={r.item.id} className="flex items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug">{r.item.label}</p>
              <p className="text-xs text-ink-soft">
                {num(Math.floor(r.stock))} {unitLabel(r.item.unit, Math.floor(r.stock))} en réserve · lot de {r.item.lot} = <strong className="text-ink">{eur(r.lotPrice)}</strong>
              </p>
              {r.blocked && <p className="text-xs text-ember-700">{r.blocked}</p>}
            </div>
            <Button size="sm" disabled={!def || r.blocked !== null} onClick={() => setItem(r.item.id)}>
              Vendre
            </Button>
          </li>
        ))}
      </ul>
      {item && def && <ActionSheet def={def} holderId={null} preset={{ catalog_item_id: item, quantity: 1 }} onClose={() => setItem(null)} />}
    </div>
  );
}

/** Sous-onglet « Village » : l'argent de tous. */
function VillageEconomy() {
  const data = useData();
  const v = data.village;
  const now = useNow(60_000);
  const fund = fundView(v, now);
  const income = useMemo(() => incomeView(data, now), [data, now]);
  const board = useMemo(() => marketBoard(v, now), [v, now]);
  const commons = useMemo(() => commonsView(data, now), [data, now]);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Caisse commune" value={eur(v.treasury_eur)} tone={v.treasury_eur < 0 ? 'ember' : 'moss'} />
        <Stat label="Dette foncière" value={eur(v.land_debt_eur)} sub={v.missed_loan_payments > 0 ? `${v.missed_loan_payments} échéance(s) manquée(s)` : 'échéances à jour'} tone={v.missed_loan_payments > 0 ? 'ember' : undefined} />
      </div>
      <Fold
        id="eco-commons"
        emoji="🏦"
        title="Caisse du village"
        defaultOpen
        summary={`Coffre ${eur(commons.vault.amount)} · ${eur(commons.vault.rate)}/h${commons.contract ? ` · contrat ${commons.contract.done}/${commons.contract.steps}` : ''}`}
        badge={!commons.collectBlocked && (commons.vault.full || !commons.daily.claimed) ? <Badge tone={commons.vault.full ? 'ember' : 'gold'}>🏦</Badge> : undefined}
      >
        <CommonsCard />
      </Fold>
      <Fold id="eco-market" emoji="🧺" title="Marché d'Organyà" summary={board.bestLot ? `Meilleur lot du jour : ${board.bestLot.item.label}, ${eur(board.bestLot.lotPrice)}` : 'Rien à vendre pour l’instant'}>
        <MarketCard />
      </Fold>
      <Fold id="eco-income" emoji="⚙️" title="Installations, commandes & services" summary={`Cette nuit ≈ ${eur(income.tonightEur)} · charges lundi ${eur(income.weeklyEur)}`}
        badge={income.chargesAtRisk ? <Badge tone="ember">!</Badge> : undefined}
      >
        <IncomeCard />
      </Fold>
      <Fold id="eco-fund" emoji="📈" title="Fonds souverain" summary={fund.invested > 0 ? `${eur(fund.invested)} placés en ETF` : `${eur(fund.total)} en liquidités`}>
        <FundCard />
      </Fold>
      <Fold id="eco-indicators" emoji="📊" title="Indicateurs économiques" summary={`Productivité ${Math.round(v.productivity_modifier_pct)} % · crypto ${eur(v.crypto_reserves_eur)}`}>
        <div className="grid gap-3">
          <Gauge label="Productivité" value={Math.round(v.productivity_modifier_pct)} good="neutral" max={150} />
          <Gauge label="Pression administrative" value={Math.round(v.admin_pressure_pct)} good="low" />
          <Gauge label="Notoriété internationale" value={Math.round(v.international_notoriety_pct)} />
          <Gauge label="Espagnol courant" value={Math.round(v.spanish_fluency_pct)} />
        </div>
        <p className="text-xs text-ink-soft">
          Réserves crypto {eur(v.crypto_reserves_eur)} ({v.crypto_mining_active ? 'minage actif' : 'minage à l’arrêt'}) · Franchise Carlage : {eur(v.carlage_injury_fee_eur)} par blessure · Gîte {v.gite_open ? 'ouvert' : 'fermé'} ·{' '}
          {v.rationing_active ? 'Rationnement en vigueur' : 'Pas de rationnement'}
        </p>
      </Fold>
    </>
  );
}

/** Sous-onglet « Moi » : mon argent privé. */
function MyEconomy() {
  const data = useData();
  const now = useNow(60_000);
  const domain = useMemo(() => domainView(data, data.me.id, now), [data, now]);
  const biz = useMemo(() => businessView(data, data.me.id, now), [data, now]);
  const services = useMemo(() => servicesView(data, now), [data, now]);
  const serviceBadge = services.toDeliver.length + services.toRate.length;
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Votre épargne" value={eur(data.me.private_wealth_eur)} sub="argent privé" />
        <Stat label="Vos entreprises" value={biz.owned.length === 0 ? '—' : `${eur(biz.perDay)} / jour`} sub={biz.owned.length === 0 ? 'aucune pour l’instant' : `${biz.owned.length} ouverte${biz.owned.length > 1 ? 's' : ''}`} />
      </div>
      <Fold
        id="eco-domain"
        emoji={domain.house.def?.icon ?? '🌾'}
        title="Mon domaine"
        defaultOpen
        summary={domain.ready > 0 ? `${domain.ready} parcelle${domain.ready > 1 ? 's' : ''} à ramasser` : domain.free > 0 ? `${domain.free} parcelle${domain.free > 1 ? 's' : ''} à semer` : `Tout pousse · grenier ${domain.granaryUsed}/${domain.granaryCap}`}
        badge={domain.ready > 0 ? <Badge tone={domain.spoiling > 0 ? 'ember' : 'gold'}>{domain.ready}</Badge> : undefined}
      >
        <DomainCard />
      </Fold>
      <Fold
        id="eco-business"
        emoji="🏪"
        title="Mes entreprises"
        summary={biz.owned.length === 0 ? 'Ouvrez une entreprise : elle rapporte même pendant votre absence' : biz.vault.full ? 'Coffre plein : relevez-le !' : `Coffre ${biz.vault.amount.toFixed(2).replace('.', ',')} € · ${eur(biz.perDay)} / jour`}
        badge={biz.owned.length > 0 && biz.vault.pct >= 0.5 ? <Badge tone={biz.vault.full ? 'ember' : 'gold'}>💰</Badge> : undefined}
      >
        <BusinessCard />
      </Fold>
      <Fold
        id="eco-services"
        emoji="🤝"
        title="Services entre joueurs"
        summary={services.toDeliver.length > 0 ? `${services.toDeliver.length} service${services.toDeliver.length > 1 ? 's' : ''} à rendre` : services.market.length > 0 ? `${services.market.length} offre${services.market.length > 1 ? 's' : ''} au marché des services` : 'Proposez vos talents aux autres joueurs'}
        badge={serviceBadge > 0 ? <Badge tone={services.toDeliver.some((c) => c.hoursLeft <= 12) ? 'ember' : 'gold'}>{serviceBadge}</Badge> : undefined}
      >
        <ServicesCard />
      </Fold>
    </>
  );
}

/** Sous-onglet « Monde » : l'armée, les conquêtes, puis le hameau face aux vrais pays. */
function WorldEconomy({ reveal }: { reveal: string | null }) {
  const data = useData();
  const now = useNow(60_000);
  const gdp = useMemo(() => gdpView(data), [data]);
  const army = useMemo(() => armyView(data, now), [data, now]);
  const conquest = useMemo(() => conquestView(data, now), [data, now]);
  const myVote = conquest.campaigns.some((k) => k.status === 'vote' && k.mine === null) || conquest.treaties.some((t) => t.mine === null);
  const danger = conquest.counter !== null || conquest.coalition !== null || conquest.held.some((h) => h.revolt);
  const vote = army.order !== null && army.order.mine === null;
  return (
    <>
      <Fold id="eco-army" defaultOpen emoji="🪖" title="Armée" summary={army.summary} badge={army.unpaid ? <Badge tone="ember">!</Badge> : vote ? <Badge tone="gold">🗳️</Badge> : undefined}>
        <ArmyCard />
      </Fold>
      <Fold id="eco-conquest" reveal={reveal === 'conquetes'} emoji="🚩" title="Conquêtes" summary={conquest.summary} badge={danger ? <Badge tone="ember">!</Badge> : myVote ? <Badge tone="gold">🗳️</Badge> : undefined}>
        <ConquestCard />
      </Fold>
      <Fold id="eco-gdp" emoji="🌍" title="PIB & rang mondial" summary={gdpSummary(gdp)} badge={gdp.sovereign.tier > 0 ? <Badge tone="gold">IV</Badge> : undefined}>
        <GdpCard />
      </Fold>
    </>
  );
}

export function EconomyScreen() {
  const param = useRoute().param;
  const tab = ecoTabOfParam(param);
  const collectivized = useData().village.collectivization_active;
  return (
    <div className="space-y-3">
      <Segmented<EcoTab> value={tab} onChange={(id) => navigate('economie', id === 'village' ? null : id, { replace: true })} options={ECO_TABS.map((t) => ({ id: t.id, label: t.label }))} />
      {collectivized && <Card tone="danger">Collectivisation en vigueur : les comptes privés sont réquisitionnés au profit de la caisse commune.</Card>}
      {tab === 'village' && <VillageEconomy />}
      {tab === 'moi' && <MyEconomy />}
      {tab === 'monde' && <WorldEconomy reveal={param} />}
    </div>
  );
}

export function Suppliers() {
  const data = useData();
  const [item, setItem] = useState<CatalogItem | null>(null);
  const def = getAction('buy_supplies');
  const v = data.village as unknown as VillageState;
  const groups = useMemo(() => {
    const map = new Map<string, CatalogItem[]>();
    for (const c of CATALOG) map.set(c.supplier, [...(map.get(c.supplier) ?? []), c]);
    return [...map.entries()];
  }, []);
  const budget = data.approvals.filter((a) => a.kind === 'budget' && a.status === 'pending');
  return (
    <div className="space-y-4">
      {data.village.track_condition_pct < 40 && <Card tone="warning">Piste dégradée ({Math.round(data.village.track_condition_pct)} %) : livraisons majorées de 40 %.</Card>}
      {budget.length > 0 && (
        <Card title="Dépenses en attente de M. Lerme" tone="river">
          <ul className="space-y-1 text-sm">
            {budget.map((a) => (
              <li key={a.id}>
                {eur(a.amount_eur ?? 0)} — demandé par {playerName(data.players, a.requested_by)} le {dateTime(a.created_at)}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-sm text-ink-soft">Toute commande coûte 1 ⚡. Au-delà de 500 €, elle attend la validation du Trésorier.</p>
      {groups.map(([supplier, items]) => (
        <section key={supplier}>
          <SectionTitle>{supplier}</SectionTitle>
          <div className="space-y-2">
            {items.map((c) => {
              const price = purchaseCost(c, 1, v);
              return (
                <Card key={c.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{c.label}</p>
                      <p className="text-xs text-ink-soft">
                        {c.kind === 'rental' ? 'Location' : 'Achat'} · {c.unit}
                        {c.customs_sensitive && ' · attention à la douane'}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {Object.entries(c.effects).map(([k, val]) => (
                          <Badge key={k} tone="moss">
                            {k.replace(/_(stock|pct|l|days)$/, '').replace(/_/g, ' ')} {Number(val) > 0 ? '+' : ''}
                            {String(val)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-serif text-lg tabular-nums">{eur(price)}</p>
                      {price !== c.price_eur && <p className="text-xs text-ink-soft line-through">{eur(c.price_eur)}</p>}
                      <Button size="sm" className="mt-1" onClick={() => setItem(c)}>
                        Commander
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      ))}
      {item && def && <ActionSheet def={def} holderId={null} preset={{ catalog_item_id: item.id }} onClose={() => setItem(null)} />}
    </div>
  );
}

export function Ledger() {
  const data = useData();
  const [account, setAccount] = useState<string>('all');
  const accounts = useMemo(() => ['all', ...new Set(data.ledger.map((l) => l.account))], [data.ledger]);
  const rows = data.ledger.filter((l) => account === 'all' || l.account === account);
  const priv = data.privateLedger;
  return (
    <div className="space-y-4">
      <Card title="Registre public">
        <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto">
          {accounts.map((a) => (
            <button key={a} onClick={() => setAccount(a)} className={cx('shrink-0 rounded-full px-3 py-1 text-xs font-semibold', account === a ? 'bg-wood-700 text-parchment-50' : 'bg-parchment-200 text-ink')}>
              {a === 'all' ? 'Tout' : ACCOUNT_LABEL[a] ?? a}
            </button>
          ))}
        </div>
        {rows.length === 0 ? (
          <Empty>Aucune écriture.</Empty>
        ) : (
          <ul className="divide-y divide-parchment-200">
            {rows.slice(0, 80).map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block leading-snug">{l.label}</span>
                  <span className="text-xs text-ink-soft">
                    {dateTime(l.created_at)} · {ACCOUNT_LABEL[l.account] ?? l.account}
                    {l.supplier ? ` · ${l.supplier}` : ''}
                    {l.player_id ? ` · ${playerName(data.players, l.player_id)}` : ''}
                  </span>
                </span>
                <span className={cx('shrink-0 font-semibold tabular-nums', l.amount_eur < 0 ? 'text-ember-600' : 'text-moss-700')}>{eur(l.amount_eur, true)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="🔒 Comptes privés" subtitle={priv.wealth.length > 1 ? 'Vue du Trésorier : tous les patrimoines.' : 'Visible de vous seul (et du Trésorier).'}>
        <ul className="mb-3 space-y-1 text-sm">
          {priv.wealth.map((w) => (
            <li key={w.player_id} className="flex justify-between">
              <span>{w.display_name}</span>
              <span className="tabular-nums">
                {eur(w.private_wealth_eur)} <span className="text-xs text-ink-soft">· {num(w.power_kwh_used)} kWh</span>
              </span>
            </li>
          ))}
        </ul>
        {priv.entries.length > 0 && (
          <ul className="divide-y divide-parchment-200 text-sm">
            {priv.entries.slice(0, 40).map((l) => (
              <li key={l.id} className="flex justify-between gap-3 py-1.5">
                <span className="min-w-0">
                  {l.label} <span className="text-xs text-ink-soft">· {dateTime(l.created_at)}</span>
                </span>
                <span className={cx('shrink-0 tabular-nums', l.amount_eur < 0 ? 'text-ember-600' : 'text-moss-700')}>{eur(l.amount_eur, true)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

