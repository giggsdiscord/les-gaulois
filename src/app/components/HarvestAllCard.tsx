/**
 * « Tout récolter » (V8.9), en tête d'Aujourd'hui : un bouton pour tout ce qui attend (prime du
 * jour, les deux coffres, récoltes mûres), puis le détail des gains dans une fenêtre.
 */
import { useMemo, useState } from 'react';
import { eur } from '../lib/format.ts';
import { harvestPlan, runHarvest, type HarvestResult } from '../lib/harvestAll.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';
import { Button, Card, Sheet } from './ui.tsx';

export function HarvestAllCard({ blocked }: { blocked: boolean }) {
  const data = useData();
  const { api, perform } = useGame();
  const now = useNow(30_000);
  const plan = useMemo(() => harvestPlan(data, now), [data, now]);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<HarvestResult[] | null>(null);

  async function harvest() {
    setBusy(true);
    const r = await perform(() => runHarvest(plan.steps, (input) => api.action(input)));
    setBusy(false);
    if (r) setResults(r);
  }

  const failed = results?.filter((r) => !r.ok).length ?? 0;
  return (
    <>
      {!blocked && (plan.worth || plan.held) && (
        <Card className="border-gold-500! bg-gold-100! p-3!">
          <div data-harvest-all>
            {plan.worth && (
              <>
                <Button size="lg" className="w-full" disabled={busy} onClick={() => void harvest()}>
                  {busy ? 'Récolte en cours…' : `🧺 Tout récolter${plan.mine >= 1 ? ` · +${eur(plan.mine)}` : ''}`}
                </Button>
                <p className="mt-1.5 text-center text-xs text-ink-soft">
                  {plan.steps.map((s) => `${s.emoji} ${s.label}`).join(' · ')} — sans énergie
                </p>
              </>
            )}
            {plan.held && <p className="mt-1 text-center text-xs text-ember-600">🌾 {plan.held}</p>}
          </div>
        </Card>
      )}
      {results && (
        <Sheet open onClose={() => setResults(null)} title={failed === results.length ? 'Rien n’a pu être récolté' : '🧺 Récolte faite'} footer={<Button className="w-full" onClick={() => setResults(null)}>Fermer</Button>}>
          <ul className="space-y-2 pb-4" data-harvest-results>
            {results.map((r) => (
              <li key={r.step.key} className={r.ok ? 'rounded-xl bg-moss-100 px-3 py-2' : 'rounded-xl bg-ember-100 px-3 py-2'}>
                <p className="text-sm font-semibold">
                  {r.ok ? r.step.emoji : '⚠️'} {r.step.label}
                </p>
                <p className="text-sm text-ink-soft">{r.text.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')}</p>
              </li>
            ))}
          </ul>
          {failed > 0 && failed < results.length && <p className="pb-4 text-sm text-ink-soft">Le reste a bien été encaissé : réessayez plus tard pour ce qui manque.</p>}
        </Sheet>
      )}
    </>
  );
}
