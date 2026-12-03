/**
 * Onglet Hameau (V6.3) : la carte d'abord (calques, pastilles, Explorer plein écran) ; **on agit en
 * touchant un bâtiment** (fiche avec sa prochaine étape et vos actions sur l'ouvrage) ou une parcelle
 * libre. Dessous : le visiteur du jour, le chantier collectif de la semaine, les voisins et le hameau
 * en chiffres — chacun à cet endroit seulement. « Toutes mes actions » ouvre le menu par catégorie.
 */
import { useMemo, useState } from 'react';
import type { ActionDef } from '../engine.ts';
import type { Structure } from '../api/types.ts';
import { ActionSheet } from '../components/ActionSheet.tsx';
import { CollectiveCard } from '../components/CollectiveCard.tsx';
import { NeighborsCard } from '../components/NeighborsCard.tsx';
import { VisitorCard } from '../components/VisitorCard.tsx';
import { ParcelSheet } from '../components/ParcelSheet.tsx';
import { StructureSheet } from '../components/StructureSheet.tsx';
import { Badge, Button, Fold, Stat } from '../components/ui.tsx';
import { VillageMap } from '../components/VillageMap.tsx';
import { collectiveView } from '../lib/collective.ts';
import { population } from '../lib/game.ts';
import { ENERGY_LABEL } from '../lib/labels.ts';
import { structurePreset } from '../lib/mapView.ts';
import { neighborsView } from '../lib/neighbors.ts';
import { priorityPlan } from '../lib/priorities.ts';
import { navigate } from '../lib/router.ts';
import { useData, useNow } from '../state/GameContext.tsx';

export function HamletScreen() {
  const data = useData();
  const now = useNow(60_000);
  const [selected, setSelected] = useState<Structure | null>(null);
  const [parcel, setParcel] = useState<string | null>(null);
  const [action, setAction] = useState<ActionDef | null>(null);
  const v = data.village;
  const pop = population(data);
  const plan = useMemo(() => priorityPlan(data, now), [data, now]);
  const collective = useMemo(() => collectiveView(data, now), [data, now]);
  const neighbors = useMemo(() => neighborsView(data, now), [data, now]);
  const priorityIds = useMemo(
    () => new Set(plan.items.slice(0, 5).map((i) => i.preset?.target_structure_id).filter((x): x is string => typeof x === 'string')),
    [plan],
  );
  // La fiche suit les données fraîches (après une action, l'ouvrage a changé)
  const current = selected ? data.structures.find((s) => s.id === selected.id) ?? selected : null;
  const mission = neighbors.mission;

  return (
    <div className="space-y-3">
      <VillageMap structures={data.structures} village={v} priorityIds={priorityIds} selectedId={current?.id ?? null} onSelect={setSelected} onParcel={setParcel} />
      <Button variant="secondary" className="w-full" onClick={() => navigate('agir')}>
        ⚡ Toutes mes actions ({data.me.action_points} ⚡ d'énergie)
      </Button>

      <VisitorCard full />

      <Fold
        id="hameau-collective"
        emoji={collective.def?.icon ?? '🧱'}
        title="Chantier de la semaine"
        summary={collective.def ? `${collective.def.label} · ${collective.pct} %` : collective.candidates.length > 0 ? 'Votez pour le prochain chantier' : collective.status}
        badge={!collective.def && collective.candidates.length > 0 ? <Badge tone="gold">vote</Badge> : undefined}
      >
        <CollectiveCard full />
      </Fold>

      <Fold
        id="hameau-neighbors"
        emoji="🏘️"
        title="Les voisins"
        summary={mission ? `${mission.def.icon} ${mission.def.title} · ${mission.done}/${mission.steps}` : neighbors.idle}
        badge={mission ? <Badge tone="gold">demande</Badge> : undefined}
      >
        <NeighborsCard full />
      </Fold>

      <Fold id="hameau-figures" emoji="📋" title="Le hameau en chiffres" summary={`${pop.total} habitants · ${ENERGY_LABEL[v.energy_tier]} · piste ${Math.round(v.track_condition_pct)} %`}>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Habitants" value={pop.total} sub={`${v.housing_capacity} lits PLU`} tone={pop.total > v.housing_capacity ? 'ember' : undefined} />
          <Stat label="Eau" value={`${v.water_capacity_l_day} L/j`} sub={`besoin ≈ ${pop.total * 150} L + potager`} tone={v.water_capacity_l_day < pop.total * 150 ? 'ember' : undefined} />
          <Stat label="Électricité" value={ENERGY_LABEL[v.energy_tier]} sub={`palier ${v.energy_tier}/5`} />
          <Stat label="Piste" value={`${Math.round(v.track_condition_pct)} %`} sub={v.track_condition_pct < 40 ? 'surcoût +40 %' : 'praticable'} tone={v.track_condition_pct < 40 ? 'ember' : 'moss'} />
        </div>
        <p className="text-sm text-ink">
          🌦️ {v.real_weather_summary}
          {v.real_news_headline ? <span className="block text-xs text-ink-soft">📰 {v.real_news_headline}</span> : null}
        </p>
      </Fold>

      {parcel && <ParcelSheet parcelId={parcel} onClose={() => setParcel(null)} />}
      {current && !action && <StructureSheet structure={current} onClose={() => setSelected(null)} onAct={setAction} />}
      {current && action && (
        <ActionSheet
          def={action}
          holderId={null}
          preset={structurePreset(action, current, data.structures)}
          onClose={() => {
            setAction(null);
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}
