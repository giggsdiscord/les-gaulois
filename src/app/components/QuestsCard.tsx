/**
 * Quêtes (V6.4) : mission du jour, chantier collectif de la semaine, prochaine étape de l'Acte — une
 * seule liste dans l'onglet Aujourd'hui. Un appui ouvre l'action, le chantier collectif (vote et
 * participants) ou la liste à cocher de l'Acte ; en bas, ce que l'Acte suivant débloque.
 */
import { useMemo, useState } from 'react';
import { getAction, type ActionDef } from '../engine.ts';
import { actGoalsView } from '../lib/actGoals.ts';
import { questsView, SCOPE_LABEL, type Quest } from '../lib/quests.ts';
import { useData, useNow } from '../state/GameContext.tsx';
import { ActionSheet } from './ActionSheet.tsx';
import { CollectiveCard } from './CollectiveCard.tsx';
import { ActGoalsSheet } from './PriorityCard.tsx';
import { Badge, Sheet, cx } from './ui.tsx';

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

function QuestRow({ quest, onOpen }: { quest: Quest; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} data-quest={quest.key} className="flex w-full items-start gap-3 px-4 py-2.5 text-left active:bg-parchment-100">
        <span className="w-7 shrink-0 pt-0.5 text-center text-xl" aria-hidden="true">
          {quest.done ? '✅' : quest.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cx('truncate font-semibold leading-snug', quest.done ? 'text-ink-soft line-through' : 'text-ink')}>{quest.title}</span>
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-ink-soft">{SCOPE_LABEL[quest.scope]}</span>
          </span>
          {quest.ratio > 0 && quest.ratio < 1 && (
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-parchment-200">
              <span className="block h-full rounded-full bg-moss-500" style={{ width: `${Math.round(quest.ratio * 100)}%` }} />
            </span>
          )}
          <span className="mt-0.5 block text-xs leading-snug text-ink-soft">
            {quest.progress ? `${quest.progress} · ` : ''}🎁 {quest.reward}
          </span>
        </span>
      </button>
    </li>
  );
}

export function QuestsCard() {
  const data = useData();
  const now = useNow(60_000);
  const view = useMemo(() => questsView(data, now), [data, now]);
  const goals = useMemo(() => actGoalsView(data), [data]);
  const [open, setOpen] = useState<'collective' | 'goals' | null>(null);
  const [action, setAction] = useState<ActionDef | null>(null);

  const go = (q: Quest) => {
    if (q.go.kind === 'action') {
      const def = getAction(q.go.code);
      if (def && !q.done) setAction(def);
    } else setOpen(q.go.kind);
  };

  return (
    <section aria-label="Quêtes" className="rounded-2xl border border-parchment-200 bg-white/80" data-testid="quests">
      <div className="flex items-baseline justify-between gap-2 px-4 pt-3">
        <h2 className="font-serif text-lg text-ink">🗺️ Quêtes</h2>
        <span className="text-xs text-ink-soft">{view.summary}</span>
      </div>
      <ul className="mt-1 divide-y divide-parchment-200">
        {view.quests.map((q) => (
          <QuestRow key={q.key} quest={q} onOpen={() => go(q)} />
        ))}
      </ul>
      {view.unlocks.items.length > 0 && (
        <button type="button" onClick={() => setOpen('goals')} className="block w-full border-t border-parchment-200 px-4 py-2 text-left text-xs text-ink-soft active:bg-parchment-100">
          <Badge tone="wood">🔒 Acte {ROMAN[view.unlocks.act]}</Badge> <span className="leading-snug">{view.unlocks.items.join(' · ')}</span>
        </button>
      )}
      {open === 'goals' && <ActGoalsSheet goals={goals} onClose={() => setOpen(null)} />}
      {open === 'collective' && (
        <Sheet open onClose={() => setOpen(null)} title="🧱 Chantier de la semaine">
          <div className="pb-4">
            <CollectiveCard full />
          </div>
        </Sheet>
      )}
      {action && <ActionSheet def={action} holderId={null} onClose={() => setAction(null)} />}
    </section>
  );
}
