/**
 * Événements extérieurs (V7.2) : l'alerte météo en cours (cause réelle, échéance), ses solutions
 * avec coût et coups de main, la prime de chaque coup de main et la série d'alertes réglées.
 * Une seule place : le Fold « Événements » de l'onglet Hameau.
 */
import { useMemo, useState } from 'react';
import { hazardsView } from '../lib/hazards.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, Card } from './ui.tsx';

export function HazardCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(60_000);
  const view = useMemo(() => hazardsView(data, now), [data, now]);
  const [busy, setBusy] = useState(false);
  const a = view.alert;
  const myAp = data.me.action_points;
  const p = view.primes;

  async function help(choice: string) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code: 'face_hazard', params: { choice } }),
      (res) => (res.ok ? res.narrative ?? 'Coup de main donné.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }

  const streak = (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <Badge tone="gold">+{p.helperEur} € par coup de main</Badge>
      <Badge tone="moss">+{p.treasuryEur} € caisse</Badge>
      {p.streak > 0 && <Badge tone="ember">série {p.streak} 🔥</Badge>}
    </div>
  );

  if (!a) {
    return (
      <Card title="🌤️ Alertes météo" subtitle="D’après la météo réelle de la vallée">
        <div className="space-y-2" data-hazard="none">
          <p className="text-sm text-ink-soft">
            Ciel calme : aucune alerte. Tempête, neige, gel, canicule ou grippe peuvent survenir selon le temps qu’il fait vraiment.
            {view.dryDays >= 3 ? ` ${view.dryDays} jours sans pluie : gare à la sécheresse.` : ''}
          </p>
          {streak}
          {view.last && <p className="text-xs text-ink-soft">Dernière alerte — {view.last}</p>}
        </div>
      </Card>
    );
  }

  const progress = a.engaged ? Math.round((a.engaged.done / a.engaged.steps) * 100) : 0;
  return (
    <Card title={`${a.def.icon} ${a.def.title}`} subtitle={`Alerte météo${a.forecast ? ' anticipée' : ''} · ${a.def.cause}`} tone={a.urgent ? 'danger' : 'warning'}>
      <div className="space-y-2" data-hazard={a.def.id}>
        <p className="text-sm text-ink">{a.def.arrival}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Badge tone={a.urgent ? 'ember' : 'neutral'}>{a.deadline}</Badge>
        </div>
        {streak}
        {a.engaged && (
          <div>
            <div className="flex justify-between text-xs text-ink-soft">
              <span>
                {a.engaged.def.icon} {a.engaged.def.label}
              </span>
              <span>
                {a.engaged.done}/{a.engaged.steps}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-parchment-200">
              <div className="h-full rounded-full bg-moss-500 transition-all" style={{ width: `${progress}%` }} />
            </div>
            {a.helpers.length > 0 && <p className="mt-0.5 text-xs text-ink-soft">Déjà là : {a.helpers.join(', ')}</p>}
          </div>
        )}
        <p className="text-xs text-ember-600">
          Sans solution : {a.ignored.label.toLowerCase()}
          {a.ignored.effects ? ` (${a.ignored.effects})` : ''}.
        </p>
        <ul className="space-y-2">
          {a.choices
            .filter((c) => !a.engaged || c.engaged)
            .map((c) => (
              <li key={c.def.id}>
                <Button className="w-full" variant="moss" disabled={busy || myAp < 1 || !!a.blocked || !!c.blocked || data.village.is_defeated} onClick={() => void help(c.def.id)}>
                  {a.engaged ? `💪 Donner un coup de main (1 ⚡)` : `${c.def.icon} ${c.def.label} (${c.def.steps > 1 ? `${c.def.steps} × ` : ''}1 ⚡${c.cost ? ` + ${c.cost}` : ''})`}
                </Button>
                <p className="mt-0.5 text-xs text-ink-soft">{a.blocked ? c.effects : c.blocked ?? c.effects}</p>
              </li>
            ))}
        </ul>
        {(a.blocked || myAp < 1) && <p className="text-xs text-ember-600">{a.blocked ?? 'Plus d’énergie aujourd’hui.'}</p>}
      </div>
    </Card>
  );
}
