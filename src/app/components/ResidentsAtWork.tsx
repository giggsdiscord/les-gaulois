/**
 * Résidents au travail (V4.9, personnalité V5.7) : un poste par résident, production de la nuit,
 * humeur et caractère. V6.3 : déplacé d'Agora → Immigration vers l'onglet Économie.
 */
import { useMemo, useState } from 'react';
import { constants as C, findWorkPost, RESIDENT_ORDERS, residentOrderBlocker, type Migrant, type OrderDef } from '../engine.ts';
import type { PublicMigrant } from '../api/types.ts';
import { Badge, Button, Card, ConfirmButton, Empty, ListRow, Sheet, cx } from './ui.tsx';
import { postChoices, residentWorkView, skillLabel, totalsParts } from '../lib/residentWork.ts';
import { lastStory, residentPersona } from '../lib/residentLife.ts';
import { playerName } from '../lib/game.ts';
import { tradeGainText, tradeOfMigrant } from '../engine.ts';
import { MIGRANT_STATUS, jobText } from '../lib/labels.ts';
import { useData, useGame, useNow } from '../state/GameContext.tsx';

/** Travail des résidents (V4.9) : un poste par résident, production de la nuit. */
export function ResidentsAtWork() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const now = useNow(60_000);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const view = useMemo(() => residentWorkView(data, now), [data, now]);
  const v = data.village;
  const selected = view.workforce.find((m) => m.id === openId) ?? null;
  const t = view.tonight;
  const tonight = totalsParts(t);
  const last = view.lastNight ? totalsParts(view.lastNight) : [];
  const story = lastStory(data);
  const persona = selected ? residentPersona(selected, data.migrants, now) : null;

  async function cheer(m: PublicMigrant) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code: 'cheer_resident', target_migrant_id: m.id }),
      (res) => (res.ok ? res.narrative ?? 'Résident encouragé.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Encouragement refusé.');
  }

  async function order(m: PublicMigrant, o: OrderDef) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code: o.code, target_migrant_id: m.id }),
      (res) => (res.ok ? res.narrative ?? 'Ordre donné.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Ordre refusé.');
    if (r?.ok && o.sentence) setOpenId(null);
  }

  async function assign(m: PublicMigrant, post: string) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code: 'assign_work_post', target_migrant_id: m.id, params: { post } }),
      (res) => (res.ok ? res.narrative ?? 'Poste mis à jour.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Affectation refusée.');
    if (r?.ok) setOpenId(null);
  }

  return (
    <>
      {view.workforce.length === 0 ? (
        <Empty>Aucun résident pour l'instant. Une fois admis, chacun reçoit un poste et produit chaque nuit.</Empty>
      ) : (
        <Card flush>
          <div className="space-y-2 px-4 pt-3 pb-2 text-sm">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="moss">{t.workers} au travail</Badge>
              {t.idle > 0 && <Badge tone="gold">{t.idle} à l'arrêt</Badge>}
              {t.unassigned > 0 && <Badge tone="ember">{t.unassigned} sans poste</Badge>}
            </div>
            <p className="text-ink-soft">
              <strong className="text-ink">Cette nuit :</strong> {tonight.length > 0 ? tonight.join(' · ') : 'rien de prévu'}
            </p>
            {last.length > 0 && <p className="text-xs text-ink-soft">Nuit dernière : {last.join(' · ')}</p>}
            {story && (
              <p data-testid="resident-story" className="rounded-xl bg-parchment-100 px-3 py-2 text-xs leading-snug">
                📖 <strong>{story.title}</strong> — {story.text}
              </p>
            )}
            {view.ban && <p className="rounded-xl bg-ember-600/10 px-3 py-2 text-xs text-ember-600">🚫 Ely a interdit les coupes jusqu'à lundi : « {view.ban.reason} ». Les bûcherons entretiennent la forêt.</p>}
          </div>
          <ul className="divide-y divide-parchment-200 border-t border-parchment-200">
            {view.workforce.map((m) => {
              const line = view.lines[m.id];
              const post = findWorkPost(m.work_post);
              const p = residentPersona(m, data.migrants, now);
              return (
                <li key={m.id}>
                  <ListRow
                    icon={post?.icon ?? '💤'}
                    title={m.full_name}
                    subtitle={
                      <>
                        {jobText(m)} {m.specialty_level}
                        {post ? ` · ${post.label}` : ''}
                        {m.status === 'forced_labor' ? ' · travaux forcés' : ''}
                        <span className="block text-xs">{p.moodIcon} {p.moodLabel} {p.mood} · {p.temper.icon} {p.temper.label}</span>
                        <span className={cx('block text-xs', line?.working ? 'text-moss-700' : 'text-ember-600')}>{line?.working ? line.note : line?.note ?? 'Sans poste'}</span>
                      </>
                    }
                    aside={!post ? <Badge tone="ember">Sans poste</Badge> : line?.skilled ? <Badge tone="moss">★</Badge> : null}
                    onClick={() => setOpenId(m.id)}
                  />
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <Sheet open={selected !== null} onClose={() => setOpenId(null)} title={selected ? selected.full_name : ''}>
        {selected && (
          <div className="space-y-3">
            <p className="text-sm text-ink-soft">
              {jobText(selected)} niveau {selected.specialty_level} · {selected.origin} · santé {selected.health_pct} %
              {selected.patron_player_id ? ` · protégé de ${playerName(data.players, selected.patron_player_id)}` : ''}
            </p>
            {tradeOfMigrant(selected) && (
              <p className="rounded-lg bg-moss/10 p-2 text-sm">
                <strong>Atout :</strong> {tradeOfMigrant(selected)!.perk} ({tradeGainText(tradeOfMigrant(selected)!, selected.specialty_level)} chaque nuit, s’il est en forme).
              </p>
            )}
            <div className="flex flex-wrap gap-1.5">
              {selected.is_naturalized && <Badge tone="moss">Citoyen</Badge>}
              <Badge tone={selected.status === 'forced_labor' ? 'ember' : 'neutral'}>{MIGRANT_STATUS[selected.status]}</Badge>
            </div>
            {persona && (
              <div data-testid="resident-persona" className="space-y-2 rounded-xl border border-parchment-300 bg-white px-3 py-2.5 text-sm">
                <p>
                  <strong>{persona.temper.icon} {persona.temper.label}</strong>
                  <span className="block text-xs leading-snug text-ink-soft">{persona.temper.summary}</span>
                </p>
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span>{persona.moodIcon} Humeur : <strong>{persona.moodLabel}</strong> ({persona.mood}/100)</span>
                    {persona.yieldText && <span className={persona.yieldText.startsWith('+') ? 'text-moss-700' : 'text-ember-600'}>rendement {persona.yieldText}</span>}
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-parchment-200">
                    <div className={cx('h-full rounded-full', persona.level === 'happy' ? 'bg-moss-600' : persona.level === 'sulk' ? 'bg-ember-600' : 'bg-gold-500')} style={{ width: `${persona.mood}%` }} />
                  </div>
                  {persona.lastDelta !== null && (
                    <p className="mt-1 text-xs text-ink-soft">
                      Nuit dernière : {persona.lastDelta > 0 ? '+' : persona.lastDelta < 0 ? '−' : '±'}{Math.abs(persona.lastDelta)}{persona.lastReason ? ` (surtout ${persona.lastReason})` : ''}
                    </p>
                  )}
                </div>
                {(persona.friend || persona.rival) && (
                  <p className="text-xs">
                    {persona.friend && <>🤝 Ami : <strong>{persona.friend}</strong></>}
                    {persona.friend && persona.rival && ' · '}
                    {persona.rival && <>⚡ Rival : <strong>{persona.rival}</strong></>}
                  </p>
                )}
                <Button variant="secondary" className="w-full" disabled={busy || persona.cheeredToday || persona.mood >= 100} onClick={() => void cheer(selected)}>
                  {persona.cheeredToday ? 'Déjà encouragé aujourd’hui' : `Encourager (+${C.CHEER_MOOD} d’humeur, ${C.CHEER_AP} ⚡)`}
                </Button>
              </div>
            )}
            {selected.private_employer_id ? (
              <p className="rounded-xl bg-parchment-100 px-3 py-2 text-sm">
                Il travaille sur le chantier privé de {playerName(data.players, selected.private_employer_id)} : pour lui donner un poste au hameau, il faut d'abord mettre fin au contrat.
              </p>
            ) : (
              <>
                <p className="text-sm">Choisissez où il travaillera chaque nuit (gratuit, sans énergie). ★ = sa spécialité : il y rend bien plus.</p>
                <div className="space-y-2">
                  {postChoices(selected).map((c) => (
                    <button
                      key={c.post.code}
                      type="button"
                      disabled={busy || c.current}
                      onClick={() => void assign(selected, c.post.code)}
                      className={cx(
                        'flex min-h-14 w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left',
                        c.current ? 'border-moss-600 bg-moss-600/10' : 'border-parchment-300 bg-white active:bg-parchment-100',
                      )}
                    >
                      <span className="text-2xl leading-none">{c.post.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5 font-semibold">
                          {c.post.label}
                          {c.skill > 1 && <Badge tone="moss">★ {skillLabel(c.skill)}</Badge>}
                          {c.current && <Badge tone="river">poste actuel</Badge>}
                        </span>
                        <span className="block text-xs leading-snug text-ink-soft">{c.post.summary}</span>
                      </span>
                    </button>
                  ))}
                </div>
                {selected.work_post && (
                  <Button variant="ghost" className="w-full" disabled={busy} onClick={() => void assign(selected, 'none')}>
                    Retirer de son poste
                  </Button>
                )}
              </>
            )}
            <div data-testid="resident-orders" className="space-y-2 rounded-xl border border-parchment-300 bg-white px-3 py-2.5">
              <p className="text-sm font-semibold">Ordres <span className="font-normal text-ink-soft">(gratuits en énergie)</span></p>
              {RESIDENT_ORDERS.map((o) => {
                const why = residentOrderBlocker(data, data.me, selected as unknown as Migrant, o.kind, now);
                const label = (
                  <>
                    {o.icon} {o.label}
                  </>
                );
                return (
                  <div key={o.code} className="space-y-0.5">
                    {o.heavy ? (
                      <ConfirmButton className="w-full" size="sm" disabled={busy || why !== null} confirmLabel={<>Confirmer : {o.label} ?</>} onConfirm={() => void order(selected, o)}>
                        {label}
                      </ConfirmButton>
                    ) : (
                      <Button variant={o.kind === 'punish' ? 'danger' : 'secondary'} size="sm" className="w-full" disabled={busy || why !== null} onClick={() => void order(selected, o)}>
                        {label}
                      </Button>
                    )}
                    <p className="text-xs leading-snug text-ink-soft">{why ?? o.summary}</p>
                  </div>
                );
              })}
            </div>
            {v.act_number >= 3 && !selected.is_naturalized && (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => void perform(() => api.submitMotion('naturalization', `Naturalisation de ${selected.full_name}`, 'Résident loyal, intégré au hameau.', { migrant_id: selected.id }), 'Motion de naturalisation déposée.')}
              >
                Proposer sa naturalisation
              </Button>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}

