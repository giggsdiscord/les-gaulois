/**
 * Conquêtes (V9.1 à V9.3) [GDD §5.25] : où l'on en est (4 étapes), carte tactile, contre-attaque et
 * campagnes en cours, meilleures cibles, progression par pays, territoires tenus. Une seule place : pli
 * « Conquêtes » d'Économie → Monde.
 */
import { useMemo, useState, type ComponentType } from 'react';
import { constants as C } from '../engine.ts';
import { CONQUEST_STEPS, conquestView, type ConquestView } from '../lib/conquest.ts';
import { eur } from '../lib/format.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { CampaignPanel, CoalitionPanel, CounterPanel, TargetBody, TerritorySheet, TreatyPanel, WorldPanel, useConquestAct } from './ConquestParts.tsx';
import { Button, More, cx } from './ui.tsx';

const mult = (n: number) => `× ${n.toFixed(2).replace('.', ',')}`;
const SHOWN = 2;

type MapProps = { view: ConquestView; onClose: () => void };

/** Bouton de la carte : le dessin et les contours ne sont téléchargés qu'au premier appui. */
function MapLauncher({ view }: { view: ConquestView }) {
  const { toast } = useGame();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [Map, setMap] = useState<ComponentType<MapProps> | null>(null);
  async function show() {
    if (Map) return setOpen(true);
    setLoading(true);
    try {
      const m = await import('./ConquestMap.tsx');
      setMap(() => m.ConquestMap);
      setOpen(true);
    } catch {
      toast('error', 'Carte introuvable : vérifiez la connexion, puis rechargez la page.');
    }
    setLoading(false);
  }
  return (
    <>
      <Button className="w-full" variant="secondary" disabled={loading} onClick={() => void show()} data-open-map>
        {loading ? 'Ouverture…' : '🗺️ Ouvrir la carte'}
      </Button>
      {open && Map && <Map view={view} onClose={() => setOpen(false)} />}
    </>
  );
}

export function ConquestCard() {
  const data = useData();
  const now = useNow(60_000);
  const { act, off } = useConquestAct();
  const view = useMemo(() => conquestView(data, now), [data, now]);
  const [picked, setPicked] = useState<string | null>(null);
  const k = view.campaign;
  const at = CONQUEST_STEPS.findIndex((s) => s.id === view.step);
  const d = view.last;
  const siege = data.village.life?.conquest?.last_defense;
  const worries = view.held.filter((h) => h.revolt || h.weak || h.cut);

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
      <MapLauncher view={view} />

      {view.counter && <CounterPanel c={view.counter} act={act} off={off} />}
      {view.coalition && <CoalitionPanel c={view.coalition} act={act} off={off} />}

      {worries.length > 0 && (
        <ul className="divide-y divide-parchment-200 rounded-xl border border-ember-600/50 bg-white text-sm" data-worries>
          {worries.slice(0, 3).map((h) => (
            <li key={h.def.id}>
              <button className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left" onClick={() => setPicked(h.def.id)}>
                <span>
                  {h.revolt ? '🔥' : h.cut ? '✂️' : '⚠️'} {h.def.name}
                </span>
                <span className="text-xs font-semibold text-ember-600">{h.revolt ? `révolte ${h.revolt}` : h.cut ? 'coupé du hameau' : 'garnison trop faible'} ›</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {view.treaties[0] && <TreatyPanel t={view.treaties[0]} others={view.treaties.length - 1} act={act} off={off} />}

      {d && !k && (
        <p className={cx('rounded-xl px-3 py-2 text-sm', d.won ? 'bg-moss-100' : 'bg-ember-100')} data-conquest-last>
          {d.won ? `🚩 Dernière bataille : ${d.name} est à nous, ${eur(d.loot_eur)} de butin.` : `🏳️ Dernière bataille : ${d.name} a tenu bon (${d.chance} % de chances).`}
        </p>
      )}

      {view.campaigns.map((c) => (
        <CampaignPanel key={c.row.def.id} k={c} act={act} off={off} />
      ))}

      {(!k || !view.closed) && view.targets.length > 0 && (
        <section>
          <h3 className="font-display text-base text-ink">Meilleures cibles</h3>
          <ul className="mt-1 divide-y divide-parchment-200 rounded-xl border border-parchment-200 bg-white">
            {view.targets
              .slice(0, k ? 1 : SHOWN)
              .map((t) => (
                <li key={t.def.id} className="px-3 py-2.5" data-territory={t.def.id}>
                  <TargetBody row={t} view={view} act={act} off={off} />
                </li>
              ))}
          </ul>
          {view.targets.length > SHOWN && <p className="mt-1 text-xs text-ink-soft">{view.targets.length} territoires attaquables : tous sont sur la carte et dans sa liste.</p>}
        </section>
      )}

      {view.held.length > 0 && <WorldPanel w={view.world} act={act} off={off} />}

      <More label={view.held.length > 0 ? `Nos territoires (${view.held.length}) : ${eur(view.tribute)} par nuit` : 'Progression'}>
        {view.progress.map((p) => (
          <div key={p.id} data-progress={p.id}>
            <p className="flex justify-between text-xs">
              <span>
                {p.flag} {p.name}
                {p.fallen && ' ✓'}
              </span>
              <span className="tabular-nums">
                {p.held} / {p.total} {p.unit}
              </span>
            </p>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-parchment-200">
              <div className="h-full rounded-full bg-moss-500" style={{ width: `${Math.round((100 * p.held) / p.total)}%` }} />
            </div>
          </div>
        ))}
        <ul className="space-y-0.5 text-xs" data-zones>
          {view.world.zones.slice(1).map((z) => (
            <li key={z.id} className="flex justify-between gap-2">
              <span>
                {z.label}
                {z.held === z.total && ' ✓'}
              </span>
              <span className="shrink-0 tabular-nums">
                {z.held} / {z.total}
              </span>
            </li>
          ))}
        </ul>
        {view.held.length > 0 && (
          <p className="text-sm">
            Tribut {eur(view.tribute + view.guards)}, garnisons {eur(view.guards)}. Dernière défense : {siege ? (siege.held ? 'tenue' : 'perdue') : 'aucune'}. La liste complète est sur la carte.
          </p>
        )}
      </More>

      <More label="Comment ça marche">
        <ul className="list-disc space-y-1 pl-4 text-xs text-ink-soft">
          <li>On n’attaque qu’un territoire qui touche les nôtres, ou une île depuis un port avec des bateaux. Le village vote, la caisse paie, chacun aide, et la bataille se joue la nuit.</li>
          <li>Les garnisons se règlent toutes seules et sont payées sur le tribut. Trop faibles : révolte, annoncée {C.CONQUEST_REVOLT_DAYS} jours avant.</li>
          <li>L’ennemi peut attaquer un territoire du front, annoncé {C.COUNTER_DAYS} jours avant. Jamais le hameau ni l’Alt Urgell.</li>
          <li>La capitale et {C.CONQUEST_SURRENDER_PCT} % d’un pays : le reste capitule. L’Andorre ouvre un 2ᵉ front, l’Espagne ou la France un 3ᵉ, {C.CONQUEST_FRONT_WORLD_PCT.join(' et ')} % du monde un 4ᵉ et un 5ᵉ.</li>
          <li>Pays vaincu : annexion (gros tribut, grèves), protectorat (tribut moyen, calme) ou alliance (petit tribut, renfort). Le village vote, c’est définitif.</li>
          <li>Chaque prise fait monter la tension mondiale. À {C.COALITION_AT}, une coalition attaque, annoncée {C.COALITION_DAYS} jours avant. Appeler les ambassades l’évite.</li>
          <li>Défaite : {C.CONQUEST_REST_DAYS} jours de repos. Vos maisons, vos champs et votre argent privé ne risquent rien.</li>
        </ul>
        {(k?.row ?? view.targets[0]) && (() => {
          const { odds, def } = (k?.row ?? view.targets[0])!;
          const d = odds.defense;
          return (
            <ul className="space-y-0.5 text-sm">
              {[
                ['Puissance de l’armée', String(odds.power)],
                ['Coups de main d’assaut', mult(odds.assaultMult)],
                ['Neige du jour en montagne', mult(odds.snowMult)],
                ...(odds.frontMult < 1 ? [['Troupes partagées entre les fronts', mult(odds.frontMult)]] : []),
                [`Défense : ${def.name} (population)`, String(d.base)],
                ['Relief', mult(d.relief)],
                ...(d.capital > 1 ? [['Capitale', mult(d.capital)]] : []),
                ...(d.home < 1 ? [['On y connaît tout le monde', mult(d.home)]] : []),
                ['Résistance du pays entamé', mult(d.resistance)],
                ...(d.zone > 1 ? [['Loin du hameau, ils nous attendent', mult(d.zone)]] : []),
                ['Renseignement et transmissions', mult(odds.intelMult)],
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
          Chances = P² ÷ (P² + D²), entre {C.CONQUEST_CHANCE_MIN} et {C.CONQUEST_CHANCE_MAX} %. Populations réelles : INE et Idescat 2025, INSEE 2023, Departament d’Estadística d’Andorre 2025, Eurostat et ONU 2025, derniers recensements pour les grandes régions du monde.
        </p>
      </More>
      <TerritorySheet id={picked} view={view} onClose={() => setPicked(null)} />
    </div>
  );
}
