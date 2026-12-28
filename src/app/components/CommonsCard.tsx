/**
 * Caisse du village (V7.3) : coffre commun à relever, loyers de la nuit, contrat de la région,
 * taxe communale votée. Une seule place : le pli « Caisse du village » de l'onglet Économie.
 */
import { useMemo, useState } from 'react';
import { constants as C } from '../engine.ts';
import { commonsView } from '../lib/commons.ts';
import { eur } from '../lib/format.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, More, Select } from './ui.tsx';

export function CommonsCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(60_000);
  const view = useMemo(() => commonsView(data, now), [data, now]);
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState('');
  const myAp = data.me.action_points;
  const off = data.village.is_defeated;

  async function act(action_code: string, params: Record<string, unknown> = {}) {
    setBusy(true);
    const r = await perform(() => api.action({ action_code, params }), (res) => (res.ok ? res.narrative ?? 'C’est fait.' : undefined));
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }

  const v = view.vault;
  const k = view.contract;
  const minutes = Math.round(v.hoursToFull * 60);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const vote = rate || String(view.tax.myVote ?? view.tax.pct);
  return (
    <div className="space-y-3" data-commons>
      <section className="rounded-xl border border-gold-300 bg-gold-50 p-3">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-lg text-ink">🏦 Coffre du village</h3>
          <span className="text-xs text-ink-soft">{eur(v.rate)} / h</span>
        </div>
        <p className="mt-1 text-2xl font-bold tabular-nums text-wood-700">{eur(v.amount)}</p>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-parchment-200">
          <div className={`h-full rounded-full ${v.full ? 'bg-ember-500' : 'bg-gold-500'}`} style={{ width: `${Math.round(v.pct * 100)}%` }} />
        </div>
        <p className="mt-1 text-xs text-ink-soft">
          {v.full ? 'Plein : relevez-le, sinon la recette est perdue.' : `Plein dans ${hours} h ${String(mins).padStart(2, '0')} (${eur(v.cap)}).`} ≈ {eur(v.perDay)} par jour.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
          <Badge tone="gold">+{eur(v.myShare)} pour vous</Badge>
          {!view.daily.claimed && <Badge tone="ember">+{eur(view.daily.eur)} prime de relève · série {view.daily.streak} 🔥</Badge>}
          <Badge tone="moss">+{eur(v.toTreasury)} caisse</Badge>
        </div>
        <Button className="mt-2 w-full" variant="primary" disabled={busy || off || !!view.collectBlocked} onClick={() => void act('collect_village_vault')}>
          🏦 Relever le coffre du village
        </Button>
        {view.collectBlocked && <p className="mt-1 text-xs text-ink-soft">{view.collectBlocked}</p>}
      </section>

      <section>
        <h3 className="font-display text-base text-ink">📶 Loyers de chaque nuit</h3>
        <ul className="mt-1 space-y-1 text-sm">
          <li className="flex justify-between">
            <span>Antenne (opérateur)</span>
            <span className="tabular-nums">{view.rents.antenna_eur > 0 ? `+${eur(view.rents.antenna_eur)}` : 'installez internet (Agora → Sociétés)'}</span>
          </li>
          <li className="flex justify-between">
            <span>Toits (coopérative solaire)</span>
            <span className="tabular-nums">{view.roofsLeased ? `+${eur(view.rents.roofs_eur)} (${view.rents.roofs} toits)` : 'non loués'}</span>
          </li>
        </ul>
        {!view.roofsLeased && (
          <>
            <Button className="mt-2 w-full" variant="moss" disabled={busy || off || myAp < 1 || !!view.roofsBlocked} onClick={() => void act('lease_roofs')}>
              ☀️ Louer les toits ({C.ROOF_RENT_EUR} € / toit / nuit · 1 ⚡)
            </Button>
            {view.roofsBlocked && <p className="mt-1 text-xs text-ink-soft">{view.roofsBlocked}</p>}
          </>
        )}
      </section>

      <section>
        <h3 className="font-display text-base text-ink">📜 Contrat de la région</h3>
        {k ? (
          <div className="mt-1 space-y-1" data-contract={k.def.id}>
            <p className="text-sm font-semibold text-ink">
              {k.def.icon} {k.def.title} <span className="font-normal text-ink-soft">· {k.def.client}</span>
            </p>
            <p className="text-sm text-ink">{k.def.ask}</p>
            <div className="flex flex-wrap gap-1.5 text-xs">
              <Badge tone={k.urgent ? 'ember' : 'neutral'}>{k.deadline}</Badge>
              <Badge tone="moss">+{eur(k.def.pay_eur)} caisse</Badge>
              <Badge tone="gold">+{eur(C.CONTRACT_HELPER_EUR)} par coup de main</Badge>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-parchment-200">
              <div className="h-full rounded-full bg-moss-500" style={{ width: `${Math.round((k.done / k.steps) * 100)}%` }} />
            </div>
            <p className="text-xs text-ink-soft">
              {k.done}/{k.steps} coups de main{k.helpers.length > 0 ? ` · ${k.helpers.join(', ')}` : ''}
            </p>
            <Button className="w-full" variant="moss" disabled={busy || off || myAp < 1 || !!k.blocked} onClick={() => void act('work_public_contract')}>
              💪 Donner un coup de main (1 ⚡)
            </Button>
            {(k.blocked || myAp < 1) && <p className="text-xs text-ember-600">{k.blocked ?? 'Plus d’énergie aujourd’hui.'}</p>}
          </div>
        ) : (
          <p className="mt-1 text-sm text-ink-soft">Aucun contrat pour l’instant : la région en propose un nouveau presque chaque nuit.</p>
        )}
        {view.lastContract && <p className="mt-1 text-xs text-ink-soft">Dernier contrat — {view.lastContract}</p>}
      </section>

      <More label="Ce qui remplit le coffre, et la taxe communale">
        <ul className="space-y-0.5 text-xs text-ink-soft">
          {v.lines.map((l) => (
            <li key={l.label} className="flex justify-between">
              <span>{l.label}</span>
              <span className="tabular-nums">+{eur(l.eur_h)} / h</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-soft">Chaque installation, le gîte, internet et chaque grande société remplissent le coffre plus vite.</p>
      <section>
        <h3 className="font-display text-base text-ink">🗳️ Taxe communale sur les coffres</h3>
        <p className="mt-1 text-sm text-ink">
          En vigueur : <strong>{view.tax.pct} %</strong> de chaque relève de coffre va à la caisse.
          {view.tax.votes > 0 ? ` ${view.tax.votes} vote${view.tax.votes > 1 ? 's' : ''} cette semaine${view.tax.leading !== null ? `, en tête : ${view.tax.leading} %` : ''}.` : ''}
        </p>
        <div className="mt-2 flex gap-2">
          <Select value={vote} onChange={(e) => setRate(e.target.value)}>
            {C.BUSINESS_TAX_RATES.map((r) => (
              <option key={r} value={String(r)}>
                {r} %
              </option>
            ))}
          </Select>
          <Button variant="secondary" disabled={busy || off} onClick={() => void act('vote_business_tax', { rate: Number(vote) })}>
            {view.tax.myVote !== null ? 'Changer mon vote' : 'Voter'}
          </Button>
        </div>
        <p className="mt-1 text-xs text-ink-soft">Décompte le lundi : le taux le plus voté s’applique.</p>
      </section>
      </More>
      {view.weekEur > 0 && <p className="text-xs text-ink-soft">Cette semaine, la caisse du village a déjà rapporté {eur(view.weekEur)}.</p>}
    </div>
  );
}
