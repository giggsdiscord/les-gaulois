/**
 * Onglet Aujourd'hui (V6.3, écran d'accueil) : votre énergie, l'Acte, les 4 réserves du hameau
 * (V6.4), puis **un seul fil** de 3 à 5 choses à faire (réponses attendues, mission du jour,
 * visiteur, voisins, élection, chantier collectif, priorités du hameau) avec un bouton « Faire » ;
 * « Journée bouclée ✅ » quand plus rien n'attend votre action. Dessous, les quêtes (V6.4) :
 * jour / semaine / Acte. (V7.4) Entre les deux : « Coup de main du jour » (HelpHandsCard).
 * (V8.9) Tout en haut : « Tout récolter » (HarvestAllCard).
 */
import { useMemo, useState } from 'react';
import { getAction, type ActionDef } from '../engine.ts';
import type { ActionInput } from '../api/types.ts';
import { ActionSheet } from '../components/ActionSheet.tsx';
import { TEMPTATION_REOPEN_EVENT } from '../components/Modals.tsx';
import { ActProgress, ItemSheet, ProgressSheet } from '../components/PriorityCard.tsx';
import { HarvestAllCard } from '../components/HarvestAllCard.tsx';
import { HelpHandsCard } from '../components/HelpHandsCard.tsx';
import { QuestsCard } from '../components/QuestsCard.tsx';
import { ReservesCard } from '../components/ReservesCard.tsx';
import { Badge, Button, Card, cx } from '../components/ui.tsx';
import { countdown } from '../lib/format.ts';
import { HARVEST_FEED_KEYS, harvestPlan } from '../lib/harvestAll.ts';
import { isDetained } from '../lib/game.ts';
import { priorityPlan, type PriorityItem } from '../lib/priorities.ts';
import { navigate } from '../lib/router.ts';
import { todayFeed, type FeedItem } from '../lib/today.ts';
import { nextAgora, todoItems } from '../lib/todo.ts';
import { useData, useNow } from '../state/GameContext.tsx';
import { useUnread } from '../state/UnreadContext.tsx';

function FeedRow({ item, onDo, onWhy }: { item: FeedItem; onDo: () => void; onWhy: (() => void) | null }) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5" data-feed={item.key}>
      <button type="button" onClick={onWhy ?? onDo} className="flex min-w-0 flex-1 items-start gap-3 text-left">
        <span className="w-7 shrink-0 pt-0.5 text-center text-xl" aria-hidden="true">
          {item.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block leading-snug', item.tone === 'info' ? 'text-sm text-ink-soft' : 'font-semibold text-ink')}>{item.title}</span>
          {item.detail && <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{item.detail}</span>}
          {(item.tone === 'urgent' || item.tag || item.energy) && (
            <span className="mt-1 flex flex-wrap gap-1">
              {item.tone === 'urgent' && <Badge tone="ember">Urgent</Badge>}
              {item.tag && <Badge tone="gold">{item.tag}</Badge>}
              {item.energy ? <Badge tone="wood">{item.energy} ⚡</Badge> : null}
            </span>
          )}
        </span>
      </button>
      <Button size="sm" variant={item.tone === 'info' ? 'secondary' : 'primary'} className="shrink-0" onClick={onDo}>
        {item.cta}
      </Button>
    </li>
  );
}

export function TodayScreen() {
  const data = useData();
  const now = useNow(30_000);
  const { counts } = useUnread();
  const me = data.me;
  const plan = useMemo(() => priorityPlan(data, now), [data, now]);
  const blocked = isDetained(me, now) || me.status === 'banished' || me.status === 'executed' || data.village.is_defeated;
  const covered = useMemo(() => harvestPlan(data, now).steps.map((s) => HARVEST_FEED_KEYS[s.key]), [data, now]);
  const feed = useMemo(() => todayFeed(todoItems(data, now, counts), plan.items, me.action_points, blocked, covered), [data, now, counts, plan, me.action_points, blocked, covered]);
  const [action, setAction] = useState<{ def: ActionDef; preset?: Partial<ActionInput> } | null>(null);
  const [why, setWhy] = useState<PriorityItem | null>(null);
  const [overview, setOverview] = useState(false);
  const agora = nextAgora(now);

  const run = (item: FeedItem) => {
    const go = item.go;
    if (go.kind === 'temptation') window.dispatchEvent(new Event(TEMPTATION_REOPEN_EVENT));
    else if (go.kind === 'route') navigate(go.name, go.param ?? null);
    else {
      const def = getAction(go.code);
      if (def) setAction({ def, preset: go.preset });
    }
  };

  return (
    <div className="space-y-3">
      <HarvestAllCard blocked={blocked} />

      <Card flush>
        <div className="flex items-center justify-between gap-3 px-4 pt-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Votre énergie</p>
            <p className="font-serif text-2xl leading-tight text-ink" aria-label={`${me.action_points} points d'énergie`}>
              {me.action_points > 0 ? '⚡'.repeat(Math.min(me.action_points, 6)) : '—'} <span className="text-base text-ink-soft">{me.action_points}</span>
            </p>
          </div>
          <p className="text-right text-xs text-ink-soft">
            Revient chaque nuit
            <br />
            Agora dans {countdown(agora.toISOString(), now)}
          </p>
        </div>
        <div className="mt-2">
          <ActProgress plan={plan} />
        </div>
        <div className="h-3" />
      </Card>

      <ReservesCard />

      <Card flush>
        <div className="flex items-baseline justify-between gap-2 px-4 pt-3">
          <h2 className="font-serif text-lg text-ink" data-testid="today-title">
            {feed.done ? 'Journée bouclée ✅' : `À faire aujourd'hui (${feed.pending})`}
          </h2>
          <button onClick={() => setOverview(true)} className="min-h-8 shrink-0 text-sm font-semibold text-wood-700">
            Pourquoi ?
          </button>
        </div>
        {feed.done && (
          <p className="px-4 pb-1 text-sm text-ink-soft">
            {blocked ? 'Vous ne pouvez pas agir pour le moment.' : 'Plus rien n’attend votre action : le hameau tourne. Revenez demain, ou passez à la Taverne. 🌿'}
          </p>
        )}
        {feed.items.length > 0 && (
          <ul className="mt-2 divide-y divide-parchment-200 border-t border-parchment-200">
            {feed.items.map((item) => (
              <FeedRow key={item.key} item={item} onDo={() => run(item)} onWhy={item.priority ? () => setWhy(item.priority!) : null} />
            ))}
          </ul>
        )}
        <button onClick={() => setOverview(true)} className="flex min-h-11 w-full items-center justify-center gap-1 border-t border-parchment-200 text-sm font-semibold text-wood-700 active:bg-parchment-100">
          Comprendre la progression{plan.items.length > 0 ? ` · ${plan.items.length} priorités du hameau` : ''} ›
        </button>
      </Card>

      <HelpHandsCard />

      <QuestsCard />

      {overview && !why && <ProgressSheet plan={plan} onClose={() => setOverview(false)} onOpen={(item) => setWhy(item)} />}
      {why && !action && (
        <ItemSheet
          item={why}
          onClose={() => setWhy(null)}
          onAct={(def, preset) => {
            setOverview(false);
            setAction({ def, preset });
          }}
        />
      )}
      {action && (
        <ActionSheet
          def={action.def}
          holderId={null}
          preset={action.preset}
          onClose={() => {
            setAction(null);
            setWhy(null);
          }}
        />
      )}
    </div>
  );
}
