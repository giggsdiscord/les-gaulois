/**
 * Progression du hameau (V4.6 → V6.3) : barre d'Acte, objectifs d'Acte, fenêtres « Comprendre la
 * progression » (Actes, 6 piliers d'autonomie, toutes les priorités) et détail d'une priorité.
 * Depuis la V6.3, les priorités s'affichent dans le fil « Aujourd'hui » (TodayScreen).
 */
import { getAction, type ActionDef } from '../engine.ts';
import type { ActionInput } from '../api/types.ts';
import { ACT_LABEL } from '../lib/labels.ts';
import type { ActGoalsView } from '../lib/actGoals.ts';
import { nextActUnlocks } from '../lib/quests.ts';
import { type Pillar, type PriorityItem, type PriorityPlan } from '../lib/priorities.ts';
import { navigate } from '../lib/router.ts';
import { Badge, Button, Sheet, cx } from './ui.tsx';

export function ItemBadges({ item }: { item: PriorityItem }) {
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {item.urgent && <Badge tone="ember">Urgent</Badge>}
      {item.goal && <Badge tone="gold">🎯 Objectif d'Acte</Badge>}
      {item.mine ? <Badge tone="moss">Vous pouvez le faire</Badge> : <Badge tone="neutral">{item.who}</Badge>}
    </span>
  );
}

function ItemRow({ item, onOpen }: { item: PriorityItem; onOpen: () => void }) {
  return (
    <li>
      <button onClick={onOpen} className="flex w-full items-start gap-3 px-4 py-3 text-left active:bg-parchment-100">
        <span className="w-7 shrink-0 pt-0.5 text-center text-xl" aria-hidden="true">
          {item.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug text-ink">{item.title}</span>
          <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{item.short}</span>
          <ItemBadges item={item} />
        </span>
        <span className="shrink-0 self-center text-lg text-wood-500" aria-hidden="true">
          ›
        </span>
      </button>
    </li>
  );
}

export function ActProgress({ plan }: { plan: PriorityPlan }) {
  const target = plan.nextAct?.at ?? 100;
  return (
    <div className="px-4">
      <div className="mb-1 flex items-baseline justify-between gap-2 text-xs text-ink-soft">
        <span>{ACT_LABEL[plan.goals.act] ?? `Acte ${plan.goals.act}`}</span>
        <span className="shrink-0 font-semibold text-ink">
          {Math.round(plan.autonomy)} %{plan.nextAct ? ` / ${plan.nextAct.at} %` : ''}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-parchment-200" role="progressbar" aria-valuenow={Math.round(plan.autonomy)} aria-valuemin={0} aria-valuemax={target}>
        <div className="h-full rounded-full bg-gradient-to-r from-wood-500 to-moss-600" style={{ width: `${Math.min(100, (plan.autonomy / target) * 100)}%` }} />
      </div>
      <p className="mt-1 text-xs text-ink-soft">
        {plan.nextAct ? `Autonomie du hameau : l'Acte ${plan.nextAct.act === 2 ? 'II' : 'III'} commence à ${plan.nextAct.at} %.` : plan.goals.act >= 4
          ? 'Acte IV atteint : montez les paliers de puissance (Économie → PIB & rang mondial).'
          : 'Autonomie : elle compte pour la souveraineté (Constitution, indépendance, énergie). L’Acte IV s’ouvre, à la maintenance de nuit, quand le PIB par habitant dépasse Saint-Marin (Économie → PIB & rang mondial).'}
      </p>
    </div>
  );
}

const ROMAN: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };

/** Liste à cocher de l'Acte en bref (V5.1) : une pastille par étape, appui = détail. */
export function ActGoalsStrip({ goals, onOpen }: { goals: ActGoalsView; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="mt-2 block w-full px-4 text-left active:bg-parchment-100" aria-label={`Objectifs de l'Acte ${ROMAN[goals.act]} : ${goals.done} sur ${goals.total}`}>
      <span className="flex items-baseline justify-between gap-2 text-xs text-ink-soft">
        <span className="font-semibold text-ink">🎯 Objectifs de l'Acte {ROMAN[goals.act]}</span>
        <span className="shrink-0 font-semibold text-ink">
          {goals.done} / {goals.total} ›
        </span>
      </span>
      <span className="mt-1 flex flex-wrap gap-1.5">
        {goals.goals.map((g) => (
          <span
            key={g.id}
            className={cx('flex h-8 min-w-8 items-center justify-center rounded-full border px-1.5 text-base', g.met ? 'border-moss-600 bg-moss-100' : 'border-parchment-300 bg-parchment-50 opacity-70')}
            title={g.label}
          >
            <span aria-hidden="true">{g.met ? '✅' : g.icon}</span>
          </span>
        ))}
      </span>
      {goals.next && (
        <span className="mt-1 block text-xs leading-snug text-ink-soft">
          Prochaine étape : <strong className="text-ink">{goals.next.label}</strong>
          {goals.next.progress ? ` (${goals.next.progress})` : ''} — {goals.next.reward}.
        </span>
      )}
    </button>
  );
}

/** Fenêtre « Objectifs de l'Acte » : chaque étape, sa progression, comment l'atteindre et sa récompense. */
export function ActGoalsSheet({ goals, onClose }: { goals: ActGoalsView; onClose: () => void }) {
  return (
    <Sheet open onClose={onClose} title={`🎯 Objectifs de l'Acte ${ROMAN[goals.act]}`}>
      <div className="space-y-3 pb-4 text-sm leading-relaxed text-ink">
        <p className="text-ink-soft">
          Chaque étape se coche toute seule dès qu'elle est atteinte (après une action ou la nuit) et verse sa récompense, une seule fois. Les remises
          d'emprunt font monter le pilier dette de l'autonomie.
        </p>
        <ul className="divide-y divide-parchment-200 rounded-2xl border border-parchment-200">
          {goals.goals.map((g) => (
            <li key={g.id} className="px-3 py-2.5">
              <div className="flex items-start gap-2">
                <span className="w-7 shrink-0 text-center text-xl" aria-hidden="true">
                  {g.met ? '✅' : g.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cx('font-semibold', g.met ? 'text-moss-700' : 'text-ink')}>{g.label}</span>
                    {g.progress && <span className="shrink-0 text-xs text-ink-soft">{g.progress}</span>}
                  </div>
                  {!g.met && g.progress && (
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-parchment-200">
                      <div className="h-full rounded-full bg-gold-500" style={{ width: `${Math.round(g.ratio * 100)}%` }} />
                    </div>
                  )}
                  <p className="mt-1 text-ink-soft">{g.met ? (g.done ? 'Cochée.' : 'Atteinte : cochée à la prochaine action ou cette nuit.') : g.hint}</p>
                  <p className="text-xs text-ink-soft">🎁 {g.reward}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="rounded-xl bg-gold-100 px-3 py-2 text-sm">
          🏆 Liste terminée : {goals.bonus}
          {goals.bonusPaid ? ' — versée !' : '.'}
        </p>
        {nextActUnlocks(goals.act).items.length > 0 && (
          <div className="rounded-xl bg-parchment-100 px-3 py-2">
            <p className="font-semibold">🔒 Débloqué à l'Acte {ROMAN[goals.act + 1]}</p>
            <ul className="mt-1 list-disc pl-5 text-ink-soft">
              {nextActUnlocks(goals.act).items.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function PillarBar({ p }: { p: Pillar }) {
  const ratio = p.max === 0 ? 0 : p.value / p.max;
  return (
    <li className="py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold text-ink">
          {p.emoji} {p.label}
        </span>
        <span className="shrink-0 text-sm text-ink-soft">
          {Math.round(p.value * 10) / 10} / {p.max} pts
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-parchment-200">
        <div className={cx('h-full rounded-full', ratio >= 0.8 ? 'bg-moss-600' : ratio >= 0.4 ? 'bg-gold-500' : 'bg-ember-600')} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </div>
      <p className="mt-1 text-sm leading-snug text-ink-soft">{p.tip}</p>
    </li>
  );
}

/** Fenêtre « Comprendre la progression » : règles du jeu en bref, piliers, toutes les priorités. */
export function ProgressSheet({ plan, onClose, onOpen }: { plan: PriorityPlan; onClose: () => void; onOpen: (item: PriorityItem) => void }) {
  return (
    <Sheet open onClose={onClose} title="Comprendre la progression">
      <div className="space-y-4 pb-4 text-sm leading-relaxed text-ink">
        <p>
          Le but : rendre le hameau <strong>autonome</strong>, puis en faire un Micro-État. L'autonomie (0 à 100 %) se gagne sur six piliers ; l'Acte II
          s'ouvre à 35 % (nouveaux ministères), l'Acte III à 70 % (Constitution, indépendance).
        </p>
        <p className="text-ink-soft">
          Chacun a 3 ⚡ d'énergie par jour (points d'action). Toute dépense de plus de 500 € doit être validée par le trésorier, et tout chantier a besoin de l'accord PLU de
          l'architecte : la demande part toute seule, l'action se fait dès que c'est validé.
        </p>
        <ActProgress plan={plan} />
        <ul className="divide-y divide-parchment-200">
          {plan.pillars.map((p) => (
            <PillarBar key={p.id} p={p} />
          ))}
        </ul>
        <h3 className="font-serif text-lg text-ink">Toutes les priorités</h3>
        {plan.items.length === 0 ? (
          <p className="text-ink-soft">Rien d'urgent : le hameau tourne. Continuez les chantiers en cours.</p>
        ) : (
          <ul className="-mx-4 divide-y divide-parchment-200 rounded-2xl border border-parchment-200">
            {plan.items.map((item) => (
              <ItemRow key={item.key} item={item} onOpen={() => onOpen(item)} />
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}

/** Détail d'une priorité : pourquoi, ce qu'il faut savoir, et le bouton pour agir. */
export function ItemSheet({ item, onClose, onAct }: { item: PriorityItem; onClose: () => void; onAct: (def: ActionDef, preset?: Partial<ActionInput>) => void }) {
  const def = item.actionCode ? getAction(item.actionCode) : undefined;
  const footer =
    def && item.mine ? (
      <Button className="w-full" size="lg" onClick={() => onAct(def, item.preset)}>
        Faire maintenant : {def.label}
      </Button>
    ) : item.route ? (
      <Button className="w-full" size="lg" onClick={() => {
        navigate(item.route!.name, item.route!.param ?? null, { replace: true });
        onClose();
      }}>
        Y aller
      </Button>
    ) : (
      <Button className="w-full" size="lg" variant="secondary" onClick={() => {
        navigate('taverne', null, { replace: true });
        onClose();
      }}>
        En parler à la Taverne
      </Button>
    );
  return (
    <Sheet open onClose={onClose} title={`${item.emoji} ${item.title}`} footer={footer}>
      <div className="space-y-3 pb-4 text-sm leading-relaxed text-ink">
        <ItemBadges item={item} />
        <div>
          <h3 className="font-semibold text-ink">Pourquoi maintenant ?</h3>
          <p>{item.why}</p>
        </div>
        {item.gain && (
          <p>
            <span className="font-semibold">Ce que ça rapporte : </span>
            {item.gain}
          </p>
        )}
        <p>
          <span className="font-semibold">Qui peut le faire : </span>
          {item.who}
        </p>
        {item.steps.length > 0 && (
          <div>
            <h3 className="font-semibold text-ink">À savoir</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-soft">
              {item.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {!item.mine && def && <p className="text-ink-soft">Ce n'est pas dans votre métier : prévenez la bonne personne, ou proposez de l'aider.</p>}
      </div>
    </Sheet>
  );
}

