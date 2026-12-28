/**
 * Morceaux communs à la carte « Conquêtes » et à la carte tactile (V9.2) [GDD §5.25] : cible à proposer,
 * campagne (vote ou coups de main), contre-attaque, garnison, fiche d'un territoire.
 */
import { useState } from 'react';
import { constants as C } from '../engine.ts';
import { costText, farTerritory, lossText, type CampaignView, type CoalitionView, type ConquestView, type CounterView, type HeldRow, type TerritoryRow, type TreatyView, type WorldView } from '../lib/conquest.ts';
import { eur } from '../lib/format.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, Segmented, Sheet, cx } from './ui.tsx';

export type Act = (code: string, params?: Record<string, unknown>) => void;

/** Envoi d'une action de conquête, avec refus affiché. */
export function useConquestAct(): { act: Act; off: boolean } {
  const data = useData();
  const { api, perform, toast } = useGame();
  const [busy, setBusy] = useState(false);
  const act: Act = (action_code, params = {}) => {
    setBusy(true);
    void perform(() => api.action({ action_code, params }), (r) => (r.ok ? r.narrative ?? 'C’est fait.' : undefined)).then((r) => {
      setBusy(false);
      if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
    });
  };
  return { act, off: busy || data.village.is_defeated };
}

const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export function Chance({ value, label = 'de chances' }: { value: number; label?: string }) {
  return (
    <div className="shrink-0 text-center">
      <p className={cx('font-serif text-xl leading-tight tabular-nums', value >= 70 ? 'text-moss-700' : value >= 40 ? 'text-wood-700' : 'text-ember-600')}>{value} %</p>
      <p className="text-[11px] leading-tight text-ink-soft">{label}</p>
    </div>
  );
}

/** Cible attaquable : chances, gains, coût, pertes, bouton « Proposer ». */
export function TargetBody({ row, view, act, off, onDone, title = true }: { row: TerritoryRow; view: ConquestView; act: Act; off: boolean; onDone?: () => void; title?: boolean }) {
  const open = !view.locked && !view.closed;
  return (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {title && (
            <p className="text-sm font-semibold leading-snug">
              {row.flag} {row.def.name} {row.best && !view.locked && <Badge tone="gold">Conseillé</Badge>}
            </p>
          )}
          <p className="text-xs text-ink-soft">{row.facts}</p>
          <p className="text-xs text-ink">
            Rapporte <strong>{eur(row.tribute)}</strong> par nuit, butin {eur(row.loot)}
          </p>
          <p className="text-xs text-ink-soft">Coût : {costText(row.cost)}</p>
          <p className="text-xs text-ink-soft">{upper(lossText(row.odds))}</p>
        </div>
        <Chance value={row.odds.chance} />
      </div>
      {open && (
        <Button
          size="sm" className="mt-1.5 min-h-11 w-full" variant={row.best ? 'primary' : 'secondary'} disabled={off || !!row.blocked}
          onClick={() => {
            act('launch_campaign', { territory: row.def.id });
            onDone?.();
          }}
        >
          🗳️ Proposer cette campagne
        </Button>
      )}
      {open && row.blocked && <p className="mt-1 text-xs text-ember-600">{row.blocked}</p>}
    </>
  );
}

export function CampaignPanel({ k, act, off, title = true }: { k: CampaignView; act: Act; off: boolean; title?: boolean }) {
  const { me } = useData();
  const territory = k.row.def.id;
  const { odds } = k.row;
  return (
    <section className="rounded-xl border border-gold-500/50 bg-white p-3" data-campaign={territory}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {title && (
            <p className="text-sm font-semibold text-ink">
              {k.row.flag} {k.row.def.name}
            </p>
          )}
          <p className="text-xs text-ink-soft">{k.row.facts}</p>
          <p className="text-xs text-ink">
            Puissance {odds.attack} contre {odds.defenders}
            {odds.frontMult < 1 && ` (troupes partagées : × ${String(odds.frontMult).replace('.', ',')})`}
          </p>
          <p className="text-xs text-ink-soft">{upper(lossText(odds))}</p>
          {k.status === 'vote' && <p className="text-xs text-ink-soft">Coût : {costText(k.row.cost)}</p>}
        </div>
        <Chance value={odds.chance} />
      </div>
      {k.status === 'vote' ? (
        <>
          <p className="mt-1 text-xs text-ink-soft">
            Proposé par {k.by} · {k.yes} oui, {k.no} non · {k.needed} oui suffisent · jusqu’à {k.when}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button size="sm" variant={k.mine === true ? 'moss' : 'secondary'} className="min-h-11" aria-pressed={k.mine === true} disabled={off} onClick={() => act('vote_campaign', { answer: 'yes', territory })}>
              {k.mine === true ? '✓ Oui' : 'Oui'}
            </Button>
            <Button size="sm" variant={k.mine === false ? 'danger' : 'secondary'} className="min-h-11" aria-pressed={k.mine === false} disabled={off} onClick={() => act('vote_campaign', { answer: 'no', territory })}>
              {k.mine === false ? '✓ Non' : 'Non'}
            </Button>
          </div>
        </>
      ) : (
        <div className="mt-2 space-y-2">
          {!k.helpBlocked &&
            k.roles.map((r) => (
              <Button key={r.def.id} variant={r.def.id === k.suggested ? 'moss' : 'secondary'} className="w-full" data-role={r.def.id} disabled={off || me.action_points < 1 || !!r.blocked} onClick={() => act('prepare_campaign', { role: r.def.id, territory })}>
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
          <p className="text-xs text-ink-soft">
            {k.helpBlocked ?? (me.action_points < 1 ? 'Plus d’énergie aujourd’hui : elle revient cette nuit.' : `Une aide par jour et par joueur · ${k.helpedToday} aujourd’hui.`)} Bataille {k.when}.
          </p>
        </div>
      )}
    </section>
  );
}

export function CounterPanel({ c, act, off }: { c: CounterView; act: Act; off: boolean }) {
  const { me } = useData();
  return (
    <section className="rounded-xl border border-ember-600/50 bg-ember-100 p-3" data-counter={c.def.id}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">🛡️ {c.def.name} va être attaqué</p>
          <p className="text-xs text-ink-soft">
            Depuis {c.from.name}, {c.when}
          </p>
          <p className="text-xs text-ink">
            Défense {c.odds.defense} contre {c.odds.attack}
          </p>
          <p className="text-xs text-ink-soft">Si on tient : {eur(c.bonus)} pour la caisse. Sinon, le territoire est perdu, et on peut le reprendre.</p>
        </div>
        <Chance value={c.odds.chance} label="de tenir" />
      </div>
      <Button variant="moss" className="mt-2 w-full" disabled={off || !!c.blocked || me.action_points < 1} onClick={() => act('defend_territory')}>
        Aider à défendre (1 ⚡) · {c.done}/{C.COUNTER_HELP_MAX}
      </Button>
      <p className="mt-1 text-xs text-ink-soft">{c.blocked ?? (me.action_points < 1 ? 'Plus d’énergie aujourd’hui : elle revient cette nuit.' : `Chances de tenir : ${c.odds.chance} → ${c.next} %.`)}</p>
    </section>
  );
}

/** Coalition (V9.3) : tous les fronts, une seule défense commune. */
export function CoalitionPanel({ c, act, off }: { c: CoalitionView; act: Act; off: boolean }) {
  const { me } = useData();
  return (
    <section className="rounded-xl border border-ember-600/50 bg-ember-100 p-3" data-coalition>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">⚔️ Coalition : attaque {c.when}</p>
          <p className="text-xs text-ink-soft">{c.countries.join(' · ')}</p>
        </div>
        <Chance value={c.worst.chance} label="au plus faible" />
      </div>
      <ul className="mt-1 text-xs text-ink">
        {c.fronts.map((x) => (
          <li key={x.def.id} className="flex justify-between gap-2">
            <span className="truncate">🛡️ {x.def.name}</span>
            <span className="shrink-0 tabular-nums">{x.chance} % de tenir</span>
          </li>
        ))}
      </ul>
      <Button variant="moss" className="mt-2 w-full" disabled={off || !!c.blocked || me.action_points < 1} onClick={() => act('defend_territory')}>
        Tout défendre (1 ⚡) · {c.done}/{C.COUNTER_HELP_MAX}
      </Button>
      <p className="mt-1 text-xs text-ink-soft">
        {c.blocked ?? (me.action_points < 1 ? 'Plus d’énergie aujourd’hui : elle revient cette nuit.' : c.next > c.worst.chance ? `Au plus faible : ${c.worst.chance} → ${c.next} %.` : 'Défense déjà au mieux.')} Sous {C.COALITION_CALM} de tension, ils rentrent chez eux.
      </p>
    </section>
  );
}

/** Sort d'un pays vaincu (V9.3) : trois choix, un appui. */
export function TreatyPanel({ t, others, act, off }: { t: TreatyView; others: number; act: Act; off: boolean }) {
  return (
    <section className="rounded-xl border border-gold-500/50 bg-white p-3" data-treaty={t.country}>
      <p className="text-sm font-semibold text-ink">
        📜 {t.flag} {t.name} est vaincu : que fait-on ?
      </p>
      <div className="mt-2 space-y-2">
        {t.options.map((o) => (
          <Button key={o.def.id} variant={o.mine ? 'moss' : 'secondary'} className="h-auto w-full py-2" aria-pressed={o.mine} disabled={off} onClick={() => act('vote_treaty', { country: t.country, regime: o.def.id })} data-regime={o.def.id}>
            <span className="flex w-full items-center justify-between gap-2 text-left">
              <span>
                {o.def.icon} {o.def.label} : {o.gain}
                <span className="block text-xs font-normal opacity-90">{o.def.summary}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums">{o.votes > 0 ? `${o.votes} 🗳️` : ''}</span>
            </span>
          </Button>
        ))}
      </div>
      <p className="mt-1 text-xs text-ink-soft">
        Vote gratuit et définitif, jusqu’à {t.when}. Sans vote : protectorat.{others > 0 && ` Encore ${others} traité${others > 1 ? 's' : ''} ensuite.`}
      </p>
    </section>
  );
}

function Bar({ value, tone }: { value: number; tone: string }) {
  return (
    <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-parchment-200">
      <div className={cx('h-full rounded-full', tone)} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

/** Contrôle du monde et tension mondiale (V9.3). */
export function WorldPanel({ w, act, off }: { w: WorldView; act: Act; off: boolean }) {
  const { me } = useData();
  return (
    <section className="space-y-2 rounded-xl border border-parchment-200 bg-white px-3 py-2 text-xs" data-world>
      <div>
        <p className="flex justify-between gap-2">
          <span className="font-semibold text-ink">
            🌍 Contrôle du monde{w.title && ` · ${w.title.icon} ${w.title.label}`}
          </span>
          <span className="shrink-0 tabular-nums">{w.text}</span>
        </p>
        <Bar value={w.pct} tone="bg-moss-500" />
        {w.next && (
          <p className="mt-0.5 text-ink-soft">
            À {w.next.pct} % : {w.next.icon} {w.next.label}, {eur(w.next.bonus_eur)} et {eur(w.next.player_eur)} pour chacun.
          </p>
        )}
      </div>
      {w.tension > 0 && (
        <div data-tension={Math.round(w.tension)}>
          <p className="flex justify-between gap-2">
            <span className="font-semibold text-ink">☎️ Tension mondiale : {w.mood}</span>
            <span className="shrink-0 tabular-nums">
              {Math.round(w.tension)} / 100
            </span>
          </p>
          <Bar value={w.tension} tone={w.tension >= 50 ? 'bg-ember-600' : 'bg-gold-500'} />
          <p className="mt-0.5 text-ink-soft">À {C.COALITION_AT}, des pays voisins attaquent ensemble. Elle baisse chaque nuit.</p>
          {w.tension >= 25 && (
            <Button size="sm" variant="secondary" className="mt-1 min-h-11 w-full" disabled={off || !!w.callBlocked || me.action_points < 1} onClick={() => act('ease_tension')}>
              ☎️ Calmer les ambassades (1 ⚡) · {w.calls}/{C.EMBASSY_MAX}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

const GUARD_OPTIONS = [{ id: 'auto', label: 'Auto' }, ...C.CONQUEST_GUARDS.map((g) => ({ id: String(g.level), label: g.label }))];

export function HeldPanel({ h, act, off }: { h: HeldRow; act: Act; off: boolean }) {
  const g = C.CONQUEST_GUARDS[h.guard]!;
  return (
    <div className="space-y-2 text-sm" data-held={h.def.id}>
      <p>
        {h.cut ? '✂️ Coupé du hameau : pas de tribut et défense réduite. Reprenez un territoire qui fait le lien.' : `Tribut : ${eur(h.tribute)} par nuit${h.cost > 0 ? `, moins ${eur(h.cost)} de garnison` : ''}.`}
      </p>
      {h.regime && !h.home && (
        <p className="text-ink-soft">
          {h.regime.icon} {h.regime.label} : {h.regime.summary}
        </p>
      )}
      {!h.home && h.regime?.self_guard != null ? null : h.home ? (
        <p className="text-ink-soft">C’est la vallée du hameau : ni garnison, ni contre-attaque.</p>
      ) : (
        <>
          <p className="text-ink-soft">
            {h.front ? '⚔️ Sur la ligne de front : il faut une forte garnison.' : '🏘️ À l’intérieur : une petite garnison suffit.'} Agitation {h.held.unrest} %.
          </p>
          {h.revolt && <p className="font-semibold text-ember-600">🔥 Révolte {h.revolt} si la garnison reste trop faible.</p>}
          {!h.weak && h.held.revolt_day && <p className="font-semibold text-moss-700">✓ La garnison est en route : la révolte sera annulée cette nuit.</p>}
          {!h.revolt && h.weak && <p className="font-semibold text-ember-600">Garnison trop faible : l’agitation monte chaque nuit.</p>}
          <div>
            <p className="mb-1 text-xs font-semibold text-ink-soft">
              Garnison {h.auto ? `automatique (${g.label.toLowerCase()})` : g.label.toLowerCase()} {g.icon}
            </p>
            <div className={cx(off && 'pointer-events-none opacity-50')}>
              <Segmented value={h.auto ? 'auto' : String(h.guard)} onChange={(guard) => act('set_garrison', { territory: h.def.id, guard })} options={GUARD_OPTIONS} />
            </div>
            <p className="text-xs text-ink-soft">« Auto » règle tout : forte au front ({C.CONQUEST_GUARDS[2]!.cost_pct} % du tribut), petite à l’intérieur ({C.CONQUEST_GUARDS[1]!.cost_pct} %).</p>
          </div>
        </>
      )}
    </div>
  );
}

/** Fiche ouverte en touchant un territoire de la carte ou de la liste. */
export function TerritorySheet({ id, view, onClose }: { id: string | null; view: ConquestView; onClose: () => void }) {
  const data = useData();
  const now = useNow(60_000);
  const { act, off } = useConquestAct();
  const far = id ? farTerritory(data, id, now) : null;
  if (!id || !far) return null;
  const target = view.targets.find((t) => t.def.id === id);
  const k = view.campaigns.find((x) => x.row.def.id === id);
  const h = view.held.find((x) => x.def.id === id);
  const c = view.counter?.def.id === id ? view.counter : null;
  return (
    <Sheet open onClose={onClose} title={`${far.row.flag} ${far.row.def.name}`}>
      <div className="space-y-3 pb-4" data-territory-sheet={id}>
        {h ? (
          <>
            <p className="text-xs text-ink-soft">
              {far.row.facts} · à nous depuis le {h.held.since.split('-').reverse().slice(0, 2).join('/')}
            </p>
            {c && <CounterPanel c={c} act={act} off={off} />}
            <HeldPanel h={h} act={act} off={off} />
          </>
        ) : k ? (
          <CampaignPanel k={k} act={act} off={off} title={false} />
        ) : target ? (
          <div>
            <TargetBody row={target} view={view} act={act} off={off} title={false} />
            {(view.locked ?? view.closed) && <p className="mt-2 text-sm text-ink">{view.locked ?? view.closed}</p>}
          </div>
        ) : (
          <>
            <p className="text-xs text-ink-soft">{far.row.facts}</p>
            <p className="text-sm">
              Trop loin pour l’instant.{' '}
              {far.ports.length > 0
                ? `Il faut d’abord un port (${far.ports.join(', ')}) et ${far.ships > 1 ? `${far.ships} bateaux` : 'un bateau'}, en vente dans la carte Armée.`
                : `Il faut d’abord tenir un voisin : ${far.via.slice(0, 5).join(', ')}${far.via.length > 5 ? '…' : ''}.`}
            </p>
            <p className="text-sm text-ink-soft">
              Rapportera {eur(far.row.tribute)} par nuit. Défense estimée : {far.row.odds.defense.total}, pour une armée de {far.row.odds.power}.
            </p>
          </>
        )}
      </div>
    </Sheet>
  );
}
