/**
 * Onglet Hameau (V6.3) : la carte d'abord (calques, pastilles, Explorer plein écran) ; **on agit en
 * touchant un bâtiment** (fiche avec sa prochaine étape et vos actions sur l'ouvrage) ou une parcelle
 * libre. Dessous (V6.4) : les événements (visiteur, voisins), la gestion automatique et le hameau
 * en chiffres — chacun à cet endroit seulement ; le chantier collectif est dans les quêtes. « Toutes mes actions » ouvre le menu par catégorie.
 */
import { useMemo, useState } from 'react';
import type { ActionDef } from '../engine.ts';
import type { Structure } from '../api/types.ts';
import { ActionSheet } from '../components/ActionSheet.tsx';
import { AutopilotCard } from '../components/AutopilotCard.tsx';
import { DomainSheet } from '../components/DomainCard.tsx';
import { NeighborsCard } from '../components/NeighborsCard.tsx';
import { ResidentsAtWork } from '../components/ResidentsAtWork.tsx';
import { ResourceBoard } from '../components/ResourceBoard.tsx';
import { HazardCard } from '../components/HazardCard.tsx';
import { VisitorCard } from '../components/VisitorCard.tsx';
import { ParcelSheet } from '../components/ParcelSheet.tsx';
import { StructureSheet } from '../components/StructureSheet.tsx';
import { Badge, Button, Fold, Stat } from '../components/ui.tsx';
import { VillageMap } from '../components/VillageMap.tsx';
import { autopilotView } from '../lib/autopilot.ts';
import { happeningsView } from '../lib/happenings.ts';
import { mapDomains } from '../lib/domain.ts';
import { population } from '../lib/game.ts';
import { ENERGY_LABEL } from '../lib/labels.ts';
import { structurePreset } from '../lib/mapView.ts';
import { priorityPlan } from '../lib/priorities.ts';
import { residentWorkView } from '../lib/residentWork.ts';
import { resourceBoard } from '../lib/resourceBoard.ts';
import { navigate } from '../lib/router.ts';
import { useData, useNow } from '../state/GameContext.tsx';

export function HamletScreen() {
  const data = useData();
  const now = useNow(60_000);
  const [selected, setSelected] = useState<Structure | null>(null);
  const [parcel, setParcel] = useState<string | null>(null);
  const [domain, setDomain] = useState<string | null>(null);
  const [action, setAction] = useState<ActionDef | null>(null);
  const v = data.village;
  const pop = population(data);
  const plan = useMemo(() => priorityPlan(data, now), [data, now]);
  const happenings = useMemo(() => happeningsView(data, now), [data, now]);
  const autopilot = useMemo(() => autopilotView(data), [data]);
  const work = useMemo(() => residentWorkView(data, now), [data, now]);
  const idle = work.tonight.unassigned;
  const resources = useMemo(() => resourceBoard(data, now), [data, now]);
  const urgentShortages = resources.alerts.filter((a) => a.urgent).length;
  const domains = useMemo(() => mapDomains(data, now), [data, now]);
  const priorityIds = useMemo(
    () => new Set(plan.items.slice(0, 5).map((i) => i.preset?.target_structure_id).filter((x): x is string => typeof x === 'string')),
    [plan],
  );
  // La fiche suit les données fraîches (après une action, l'ouvrage a changé)
  const current = selected ? data.structures.find((s) => s.id === selected.id) ?? selected : null;

  return (
    <div className="space-y-3">
      <VillageMap structures={data.structures} village={v} priorityIds={priorityIds} selectedId={current?.id ?? null} onSelect={setSelected} onParcel={setParcel} domains={domains} onDomain={setDomain} />
      <DomainSheet playerId={domain} onClose={() => setDomain(null)} />
      <Button variant="secondary" className="w-full" onClick={() => navigate('agir')}>
        ⚡ Toutes mes actions ({data.me.action_points} ⚡ d'énergie)
      </Button>

      <Fold
        id="hameau-events"
        emoji="📯"
        title="Événements"
        summary={happenings.summary}
        defaultOpen
        badge={happenings.urgent ? <Badge tone="ember">urgent</Badge> : happenings.items.length > 0 ? <Badge tone="gold">{happenings.items.length}</Badge> : undefined}
      >
        <HazardCard />
        <VisitorCard full />
        <NeighborsCard full />
      </Fold>

      <Fold
        id="hameau-villagers"
        emoji="👥"
        title="Villageois"
        summary={work.workforce.length === 0 ? 'Aucun résident pour l’instant' : `${work.workforce.length} résident${work.workforce.length > 1 ? 's' : ''} · ${work.tonight.workers} au travail${idle ? ` · ${idle} sans poste` : ''}`}
        badge={idle > 0 ? <Badge tone="ember">{idle}</Badge> : undefined}
      >
        <ResidentsAtWork />
      </Fold>

      <Fold
        id="hameau-resources"
        emoji="📦"
        title="Ressources & prévisions"
        summary={resources.summary}
        badge={resources.alerts.length > 0 ? <Badge tone={urgentShortages > 0 ? 'ember' : 'gold'}>{resources.alerts.length}</Badge> : undefined}
      >
        <ResourceBoard board={resources} />
      </Fold>

      <Fold id="hameau-auto" emoji="⚙️" title="Gestion automatique" summary={autopilot.summary}>
        <AutopilotCard />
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
