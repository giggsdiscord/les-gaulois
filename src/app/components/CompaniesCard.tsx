/**
 * Grandes sociétés (V6.7) : proposition d'implantation à voter, attractivité détaillée, impôt sur les
 * sociétés à voter, sociétés installées (impôt, emplois, menace de départ), puissance, internet et
 * prochaines sociétés à attirer. Agora → Sociétés (carte unique).
 */
import { useMemo, useState } from 'react';
import { constants as C } from '../engine.ts';
import { eur } from '../lib/format.ts';
import { attractTip, companiesView } from '../lib/companies.ts';
import { useData, useGame } from '../state/GameContext.tsx';
import { Badge, Button, Fold, cx } from './ui.tsx';

export function CompaniesCard() {
  const data = useData();
  const { api, perform, toast } = useGame();
  const cv = useMemo(() => companiesView(data), [data]);
  const [busy, setBusy] = useState(false);
  const tip = attractTip(cv);

  async function run(action_code: string, params: Record<string, string> = {}) {
    setBusy(true);
    const r = await perform(
      () => api.action({ action_code, params }),
      (res) => (res.ok ? res.narrative ?? 'C’est fait.' : undefined),
    );
    setBusy(false);
    if (r && !r.ok) toast('error', r.error ?? 'Action refusée.');
  }

  const o = cv.offer;
  return (
    <div className="space-y-3" data-companies-card>
      {/* Proposition d'implantation */}
      {o && (
        <section aria-label="Proposition" data-company-offer={o.def.id} className="rounded-xl border border-gold-500/60 bg-gold-100/60 p-3">
          <p className="text-sm font-semibold">
            {o.def.icon} {o.def.name} veut s’installer
          </p>
          <p className="text-xs text-ink-soft">
            {C.COMPANY_SECTORS[o.def.sector].label} · {o.def.site}. {o.def.summary}
          </p>
          <p className="mt-1 text-xs">
            {eur(o.def.entry_eur)} à l’arrivée · ≈ {eur(o.taxWeek)} d’impôt / semaine · {o.def.jobs} emploi{o.def.jobs > 1 ? 's' : ''} · +{o.def.power} {C.COMPANY_SECTORS[o.def.sector].powerLabel.toLowerCase()}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            Oui {o.yes} · Non {o.no} · il faut {o.needed} voix · vote jusqu’au {o.dueDay.split('-').reverse().slice(0, 2).join('/')}
          </p>
          {o.mine === null ? (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button disabled={busy} onClick={() => void run('vote_company_offer', { answer: 'yes' })}>
                👍 Oui
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => void run('vote_company_offer', { answer: 'no' })}>
                👎 Non
              </Button>
            </div>
          ) : (
            <p className="mt-2 text-xs font-semibold">Vous avez voté {o.mine ? 'oui' : 'non'}.</p>
          )}
        </section>
      )}

      {/* Attractivité */}
      <section aria-label="Attractivité" className="rounded-xl border border-parchment-200 bg-white p-3">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-semibold">🧲 Attractivité</p>
          <p className="text-lg font-bold" data-attract>
            {cv.attract}
            <span className="text-xs font-normal text-ink-soft">/100</span>
          </p>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-parchment-200">
          <div className="h-full rounded-full bg-moss-600" style={{ width: `${cv.attract}%` }} />
        </div>
        {tip && <p className="mt-2 text-xs">💡 {tip}</p>}
        <ul className="mt-2 space-y-1">
          {cv.factors.map((f) => (
            <li key={f.key} className="text-xs">
              <div className="flex justify-between">
                <span>{f.label}</span>
                <span className={cx('font-semibold', f.points === f.max ? 'text-moss-700' : f.points === 0 ? 'text-ember-600' : '')}>
                  {f.points}/{f.max}
                </span>
              </div>
              <p className="text-ink-soft">{f.hint}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Impôt sur les sociétés */}
      <section aria-label="Impôt sur les sociétés" className="rounded-xl border border-parchment-200 bg-white p-3">
        <p className="text-sm font-semibold">🧾 Impôt sur les sociétés : {cv.tax.current} %</p>
        <p className="text-xs text-ink-soft">
          Plus il est bas, plus elles viennent ; plus il est haut, plus chacune rapporte. Le taux le plus voté s’applique lundi
          {cv.tax.voters > 0 ? ` (${cv.tax.voters} vote${cv.tax.voters > 1 ? 's' : ''}, en tête : ${cv.tax.outcome} %)` : ''}.
        </p>
        <div className="mt-2 grid grid-cols-5 gap-1">
          {cv.tax.rates.map((r) => (
            <Button key={r} size="sm" variant={cv.tax.mine === r ? 'primary' : 'secondary'} disabled={busy} onClick={() => void run('vote_corp_tax', { rate: String(r) })}>
              {r} %
            </Button>
          ))}
        </div>
      </section>

      {/* Sociétés installées */}
      {cv.installed.length > 0 && (
        <section aria-label="Sociétés installées" className="space-y-2">
          <p className="text-sm font-semibold">
            🏢 Installées · ≈ {eur(cv.taxWeek)} d’impôt / semaine · {cv.plan.staffed}/{cv.plan.jobs} emplois pourvus
          </p>
          <ul className="space-y-2">
            {cv.installed.map((r) => (
              <li key={r.def.id} data-company={r.def.id} className={cx('rounded-lg border p-2', r.threat ? 'border-ember-600 bg-ember-100' : 'border-parchment-200 bg-white')}>
                <p className="text-sm font-semibold">
                  {r.def.icon} {r.def.name} <span className="font-normal text-ink-soft">· {C.COMPANY_SECTORS[r.def.sector].label}</span>
                </p>
                <p className="text-xs text-ink-soft">
                  ≈ {eur(r.taxWeek)} / semaine · {r.staffed}/{r.def.jobs} résident{r.def.jobs > 1 ? 's' : ''} · {eur(r.taxPaid)} versés depuis le {r.since.split('-').reverse().join('/')}
                </p>
                {r.threat && (
                  <p className="text-xs font-semibold text-ember-600">
                    ⚠️ Menace de partir ({r.unhappy}/{C.COMPANY_LEAVE_NIGHTS} nuits) : {r.threat}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {cv.plan.staffed < cv.plan.jobs && <p className="text-xs text-ink-soft">Postes vacants : accueillez des résidents (Agora → Immigration) pour faire tourner les sociétés à plein.</p>}
        </section>
      )}

      {/* Puissance */}
      {cv.powerTotal > 0 && (
        <section aria-label="Puissance" className="rounded-xl border border-river-600/40 bg-river-100/50 p-3">
          <p className="text-sm font-semibold">⚜️ Puissance du hameau : {cv.powerTotal}</p>
          <ul className="mt-1 space-y-0.5">
            {cv.power.filter((p) => p.points > 0).map((p) => (
              <li key={p.key} className="text-xs">
                {p.icon} {p.label} {p.points} — {p.effect}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Internet */}
      <section aria-label="Internet" className="flex items-center gap-2 rounded-xl border border-parchment-200 bg-white p-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">🌐 Internet : {cv.internet.name}</p>
          <p className="text-xs text-ink-soft">
            {cv.internet.next ? `Prochain : ${cv.internet.next.icon} ${cv.internet.next.name} (${eur(cv.internet.next.cost_eur)}, caisse commune, 1 ⚡)` : 'Le hameau a la fibre.'}
            {cv.internet.blocked && cv.internet.next ? ` — ${cv.internet.blocked}` : ''}
          </p>
        </div>
        {cv.internet.next && (
          <Button size="sm" disabled={busy || cv.internet.blocked !== null || data.me.action_points < 1} onClick={() => void run('install_internet')}>
            Raccorder
          </Button>
        )}
      </section>

      {/* Prochaines sociétés */}
      <Fold id="agora-companies-targets" emoji="🎯" title="Sociétés à attirer" summary={cv.targets.length ? `${cv.targets.filter((t) => !t.missing).length} prête(s) à venir sur ${cv.targets.length}` : 'Toutes celles de cet Acte sont là'}>
        <ul className="space-y-2">
          {cv.targets.map((t) => (
            <li key={t.def.id} data-target={t.def.id} className="rounded-lg border border-parchment-200 bg-white p-2">
              <p className="text-sm font-semibold">
                {t.def.icon} {t.def.name}
                {!t.missing && <Badge tone="moss" className="ml-1">peut venir</Badge>}
              </p>
              <p className="text-xs text-ink-soft">
                {C.COMPANY_SECTORS[t.def.sector].label} · attractivité {t.def.min_attract} · {eur(t.def.revenue_week_eur)} de chiffre d’affaires / semaine
              </p>
              {t.missing && <p className="text-xs text-ember-600">{t.missing}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-ink-soft">Chaque nuit, une société prête peut proposer de venir ; les plus grandes n’arrivent qu’à l’Acte III. Noms inventés, toute ressemblance est voulue.</p>
      </Fold>
    </div>
  );
}
