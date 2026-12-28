/**
 * « Coup de main du jour » (V7.4) : alerte météo, voisins, contrat de la région et chantier de la
 * semaine réunis dans une seule carte de l'onglet Aujourd'hui, un bouton chacun (1 ⚡).
 * Rien à afficher s'il n'y a aucune demande ouverte.
 */
import { useMemo, useState } from 'react';
import { helpingHands, type HelpHand } from '../lib/helpingHands.ts';
import { navigate } from '../lib/router.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Badge, Button, Card } from './ui.tsx';

export function HelpHandsCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(60_000);
  const hands = useMemo(() => helpingHands(data, now), [data, now]);
  const [busy, setBusy] = useState<string | null>(null);
  if (hands.length === 0) return null;
  const myAp = data.me.action_points;
  const off = data.village.is_defeated;

  async function help(h: HelpHand) {
    if (!h.action) {
      navigate(h.route.name, h.route.param, { replace: true });
      return;
    }
    setBusy(h.title);
    const r = await perform(() => api.action(h.action!), (res) => (res.ok ? res.narrative ?? 'Merci pour le coup de main !' : undefined));
    setBusy(null);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }

  return (
    <Card flush>
      <div className="px-4 pt-3">
        <h2 className="font-serif text-lg text-ink">🤝 Coup de main du jour</h2>
        <p className="text-xs text-ink-soft">Tout ce que le hameau demande, au même endroit : 1 ⚡ le coup de main.</p>
      </div>
      <ul className="mt-2 divide-y divide-parchment-200 border-t border-parchment-200" data-help-hands>
        {hands.map((h) => (
          <li key={h.title} className="px-4 py-2.5" data-help={h.kind}>
            <div className="flex items-center gap-3">
              <span className="w-7 shrink-0 text-center text-xl" aria-hidden="true">
                {h.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug text-ink">{h.title}</p>
                <p className="text-xs leading-snug text-ink-soft">
                  {h.from} · {h.action ? `${h.done}/${h.steps}` : 'à choisir'} · {h.deadline}
                </p>
              </div>
              <Button
                size="sm"
                variant={h.action ? 'primary' : 'secondary'}
                className="shrink-0"
                disabled={!!busy || off || (!!h.action && (myAp < h.energy || !!h.blocked))}
                onClick={() => void help(h)}
              >
                {h.action ? 'Aider' : 'Choisir'}
              </Button>
            </div>
            <div className="mt-1 flex flex-wrap gap-1 pl-10 text-xs">
              {h.urgent && <Badge tone="ember">Urgent</Badge>}
              <Badge tone="gold">{h.reward}</Badge>
            </div>
            {h.steps > 0 && h.action && (
              <div className="mt-1 ml-10 h-1.5 overflow-hidden rounded-full bg-parchment-200">
                <div className="h-full rounded-full bg-moss-500" style={{ width: `${Math.min(100, Math.round((h.done / h.steps) * 100))}%` }} />
              </div>
            )}
            {h.blocked && <p className="mt-1 pl-10 text-xs text-ink-soft">{h.blocked}</p>}
          </li>
        ))}
      </ul>
      {myAp < 1 && <p className="px-4 py-2 text-xs text-ember-600">Plus d’énergie aujourd’hui : elle revient cette nuit.</p>}
    </Card>
  );
}
