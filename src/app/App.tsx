/**
 * Coquille de l'application (téléphone) : connexion, en-tête, menu du compte, bandeaux, barre des
 * 5 onglets (V6.3 : Aujourd'hui · Hameau · Économie · Agora · Taverne), écrans, retours visuels
 * après une action et visite guidée à la première connexion.
 */
import { useEffect, useMemo, useState } from 'react';
import { useInstallAction } from './components/InstallApp.tsx';
import { NotificationsSheet } from './components/NotificationsSheet.tsx';
import { UnreadProvider, useUnread } from './state/UnreadContext.tsx';
import { ChangePinModal, TemptationModal } from './components/Modals.tsx';
import { GainBurst } from './components/Feedback.tsx';
import { TourSheet, useFirstTour } from './components/Tour.tsx';
import { SwordsIcon } from './components/icons.tsx';
import { Avatar, Button, Card, ConfirmButton, ListRow, Sheet, Spinner, ToastStack, cx } from './components/ui.tsx';
import { sovereignAct } from './engine.ts';
import { isDetained } from './lib/game.ts';
import { dateTime, eur } from './lib/format.ts';
import { DUEL_MODE } from './lib/labels.ts';
import { TABS, tabOf, type TabId } from './lib/navigation.ts';
import { approvalsToDecide, unvotedProposals } from './lib/todo.ts';
import { navigate, useRoute } from './lib/router.ts';
import { AccountScreen } from './screens/AccountScreen.tsx';
import { AdminScreen } from './screens/AdminScreen.tsx';
import { AgoraScreen } from './screens/AgoraScreen.tsx';
import { DuelScreen } from './screens/DuelScreen.tsx';
import { EconomyScreen } from './screens/EconomyScreen.tsx';
import { VillagersScreen } from './screens/VillagersScreen.tsx';
import { GazetteScreen, TavernScreen } from './screens/GazetteScreen.tsx';
import { HamletScreen } from './screens/HamletScreen.tsx';
import { ActScreen } from './screens/JobScreen.tsx';
import { LoginScreen } from './screens/LoginScreen.tsx';
import { TodayScreen } from './screens/TodayScreen.tsx';
import { useData, useGame, useNow } from './state/GameContext.tsx';

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

type Panel = 'menu' | 'notifications' | 'pin' | 'tour' | null;

function Header({ onMenu }: { onMenu: () => void }) {
  const data = useData();
  const { api } = useGame();
  const v = data.village;
  const me = data.me;
  return (
    <header className="wood-bar safe-top sticky top-0 z-30 text-parchment-50 shadow-md">
      <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-lg leading-tight">Les Gaulois</p>
          <p className="truncate text-[11px] text-parchment-200">
            Acte {ROMAN[sovereignAct(v)] ?? v.act_number} · caisse {eur(v.treasury_eur)} · {Math.round(v.real_temp_c)}°C
          </p>
        </div>
        <button
          onClick={() => navigate('agir')}
          className="min-h-9 rounded-full bg-black/25 px-3 text-xs font-bold tabular-nums active:bg-black/40"
          aria-label={`${me.action_points} d'énergie (points d'action) : voir toutes mes actions`}
        >
          ⚡ {me.action_points}
        </button>
        <button onClick={onMenu} className="-mr-1 flex items-center gap-1 rounded-full p-1 active:bg-black/25" aria-label="Menu du compte">
          <Avatar emoji={me.avatar_emoji} color={me.avatar_color} size="sm" />
          <span className="text-lg leading-none text-parchment-200" aria-hidden="true">
            ☰
          </span>
        </button>
      </div>
      {api.mode === 'demo' && <p className="bg-gold-500 py-0.5 text-center text-[11px] font-semibold text-ink">Mode démo — partie locale à ce navigateur (aucun serveur)</p>}
    </header>
  );
}

/** Menu du compte (avatar de l'en-tête) : fiche, journal, fournisseurs, registres, notifications, installation, PIN, visite, administration, déconnexion. */
function AccountMenu({ onClose, onPanel, onInstall, canInstall }: { onClose: () => void; onPanel: (p: Panel) => void; onInstall: () => void; canInstall: boolean }) {
  const data = useData();
  const { api, signOut } = useGame();
  const me = data.me;
  const go = (name: string, param?: string) => {
    // Remplace l'entrée d'historique de la fenêtre : « retour » ramène à l'écran d'avant le menu
    navigate(name, param, { replace: true });
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Mon compte">
      <div className="mb-4 flex items-center gap-3">
        <Avatar emoji={me.avatar_emoji} color={me.avatar_color} size="lg" />
        <div className="min-w-0">
          <p className="font-serif text-lg leading-tight">
            {me.display_name} <span className="text-sm text-ink-soft">({me.character_name})</span>
          </p>
          <p className="text-sm text-ink-soft">{me.role_title}</p>
          <p className="text-sm font-semibold tabular-nums">
            ⚡ {me.action_points} d'énergie · {eur(me.private_wealth_eur)} privés
          </p>
        </div>
      </div>
      <Card flush className="divide-y divide-parchment-200">
        <ListRow icon="🧾" title="Ma fiche" subtitle="Santé, patrimoine, apprentis, délégation" onClick={() => go('compte', 'fiche')} />
        <ListRow icon="📓" title="Mon journal" subtitle="Mes actions et mes comptes privés" onClick={() => go('compte', 'journal')} />
        <ListRow icon="🚚" title="Fournisseurs" subtitle="Catalogue et commandes du hameau" onClick={() => go('compte', 'fournisseurs')} />
        <ListRow icon="📚" title="Registres" subtitle="Comptes de la caisse commune" onClick={() => go('compte', 'registre')} />
      </Card>
      <Card flush className="mt-3 divide-y divide-parchment-200">
        <ListRow icon="🔔" title="Notifications" subtitle="Être prévenu sur ce téléphone" onClick={() => onPanel('notifications')} />
        {canInstall && (
          <ListRow
            icon="📲"
            title="Installer l'appli"
            subtitle="Plein écran depuis l'écran d'accueil"
            onClick={() => {
              onClose();
              onInstall();
            }}
          />
        )}
        <ListRow icon="🧭" title="Revoir la visite guidée" subtitle="Les 6 onglets en 1 minute" onClick={() => onPanel('tour')} />
        <ListRow icon="🔑" title="Changer mon code PIN" onClick={() => onPanel('pin')} />
        {me.is_admin && <ListRow icon="🛠️" title="Administration" subtitle="Sauvegardes, joueurs, Maître du Jeu" onClick={() => go('admin')} />}
      </Card>
      <ConfirmButton className="mt-4 w-full" variant="secondary" confirmLabel="Toucher encore pour se déconnecter" onConfirm={() => void signOut()}>
        Se déconnecter
      </ConfirmButton>
      {api.mode === 'demo' && <p className="mt-3 text-center text-xs text-ink-soft">Mode démo : partie locale à ce téléphone.</p>}
    </Sheet>
  );
}

function Banners() {
  const data = useData();
  const route = useRoute();
  const now = useNow(30_000);
  const me = data.me;
  const v = data.village;
  const myDuel = data.duels.find((d) => d.status === 'active' && (d.player_a_id === me.id || d.player_b_id === me.id));
  const banners: { tone: string; text: string; action?: { label: string; go: () => void } }[] = [];
  if (v.is_defeated) banners.push({ tone: 'bg-ember-600 text-white', text: `Partie perdue : ${v.defeat_reason ?? 'le hameau est tombé'}. L'administrateur peut restaurer une sauvegarde.` });
  if (isDetained(me, now)) banners.push({ tone: 'bg-ember-100 text-ink', text: `Vous êtes au cachot jusqu'au ${dateTime(me.is_detained_until)} : ni action ni vote.` });
  if (me.status === 'forced_labor') banners.push({ tone: 'bg-ember-100 text-ink', text: `Travaux d'intérêt général jusqu'au ${dateTime(me.forced_labor_until)}.` });
  if (me.status === 'banished' || me.status === 'executed') banners.push({ tone: 'bg-ink text-parchment-50', text: me.status === 'banished' ? 'Vous avez été banni du hameau.' : 'Vous avez été exécuté par le Tribunal Public.' });
  if (myDuel && !(route.name === 'duel' && route.param === myDuel.id)) {
    banners.push({
      tone: 'bg-gold-100 text-ink',
      text: `⚔️ Vous êtes attendu en duel — ${DUEL_MODE[myDuel.mode]}.`,
      action: { label: myDuel.mode === 'target' ? 'Jouer' : "Entrer dans l'arène", go: () => navigate('duel', myDuel.id) },
    });
  }
  if (banners.length === 0) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-2 px-4 pt-3">
      {banners.map((b, i) => (
        <div key={i} className={cx('flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm shadow-sm', b.tone)}>
          <span>{b.text}</span>
          {b.action && (
            <Button size="sm" onClick={b.action.go}>
              {b.action.label}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

function BottomNav({ badges, active }: { badges: Partial<Record<TabId, number>>; active: TabId | null }) {
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-wood-700/30 bg-parchment-50/95 backdrop-blur">
      <div className="mx-auto grid max-w-3xl grid-cols-6">
        {TABS.map((item) => {
          const on = item.id === active;
          const badge = badges[item.id] ?? 0;
          return (
            <button
              key={item.id}
              data-tab={item.id}
              onClick={() => (on ? window.scrollTo({ top: 0, behavior: 'smooth' }) : navigate(item.id))}
              aria-label={badge ? `${item.label} (${badge})` : item.label}
              className={cx('relative flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold', on ? 'text-wood-700' : 'text-ink-soft')}
              aria-current={on ? 'page' : undefined}
            >
              <span className={cx('flex h-8 w-14 items-center justify-center rounded-full text-xl transition-colors', on ? 'bg-wood-600/12' : 'grayscale-[40%]')} aria-hidden="true">
                {item.emoji}
              </span>
              <span className="max-w-full truncate px-0.5">{item.label}</span>
              {badge ? <span className="absolute right-[calc(50%-1.6rem)] top-1 min-w-4 rounded-full bg-ember-600 px-1 text-[10px] leading-4 text-white">{badge}</span> : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function Shell() {
  const data = useData();
  const route = useRoute();
  const now = useNow(60_000);
  const me = data.me;
  const [panel, setPanel] = useState<Panel>(null);
  const [firstTour, setFirstTour] = useFirstTour(me.id);
  const install = useInstallAction();
  const { counts } = useUnread();
  // Pastilles (V6.3) : seulement ce qui demande votre action
  const badges = useMemo<Partial<Record<TabId, number>>>(() => {
    const pendingTemptation = data.temptations.some((t) => t.choice === 'pending' && new Date(t.expires_at) > now) ? 1 : 0;
    const myDuels = data.duels.filter((d) => d.status === 'active' && (d.player_a_id === me.id || d.player_b_id === me.id)).length;
    return {
      aujourdhui: approvalsToDecide(data, now).length + pendingTemptation,
      agora: unvotedProposals(data, now).length + myDuels,
      taverne: counts?.whisper ?? 0,
    };
  }, [data, now, me.id, counts?.whisper]);
  const active = tabOf(route.name);
  // Changement d'écran ou de sous-onglet : retour en haut
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.name, route.param]);

  let screen;
  switch (route.name) {
    case 'hameau':
      screen = <HamletScreen />;
      break;
    case 'agir':
      screen = <ActScreen />;
      break;
    case 'economie':
      screen = <EconomyScreen />;
      break;
    case 'villageois':
      screen = <VillagersScreen />;
      break;
    case 'agora':
      screen = <AgoraScreen />;
      break;
    case 'taverne':
      screen = <TavernScreen />;
      break;
    case 'gazette':
      screen = <GazetteScreen />;
      break;
    case 'compte':
      screen = <AccountScreen />;
      break;
    case 'admin':
      screen = <AdminScreen />;
      break;
    case 'duel':
      screen = <DuelScreen duelId={route.param} />;
      break;
    default:
      screen = <TodayScreen />;
  }

  const showTour = panel === 'tour' || (firstTour && !me.must_change_pin);
  return (
    <div className="min-h-dvh bg-parchment-50 text-ink">
      <Header onMenu={() => setPanel('menu')} />
      <Banners />
      <main className="mx-auto max-w-3xl px-4 pb-28 pt-4">{screen}</main>
      <BottomNav badges={badges} active={active} />
      <GainBurst />
      {panel === 'menu' && <AccountMenu onClose={() => setPanel(null)} onPanel={setPanel} onInstall={install.start} canInstall={install.mode === 'prompt' || install.mode === 'ios'} />}
      {panel === 'notifications' && <NotificationsSheet onClose={() => setPanel(null)} />}
      {panel === 'pin' && <ChangePinModal onClose={() => setPanel(null)} />}
      {showTour && (
        <TourSheet
          playerId={me.id}
          onClose={() => {
            setFirstTour(false);
            setPanel(null);
          }}
        />
      )}
      {install.sheet}
      {me.must_change_pin ? <ChangePinModal forced /> : !showTour && <TemptationModal />}
    </div>
  );
}

export function App() {
  const { token, data, error, refresh, signOut } = useGame();
  if (!token) {
    return (
      <>
        <LoginScreen />
        <ToastStack />
      </>
    );
  }
  if (!data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-parchment-50 p-6 text-center text-ink">
        {error ? (
          <>
            <p className="font-serif text-xl">Impossible de joindre le hameau</p>
            <p className="max-w-sm text-sm text-ink-soft">{error}</p>
            <div className="flex gap-2">
              <Button onClick={() => void refresh()}>Réessayer</Button>
              <Button variant="secondary" onClick={() => void signOut()}>
                Changer de joueur
              </Button>
            </div>
          </>
        ) : (
          <>
            <SwordsIcon className="h-10 w-10 animate-pulse text-wood-600" />
            <Spinner />
            <p className="text-sm text-ink-soft">Ouverture des portes du hameau…</p>
          </>
        )}
        <ToastStack />
      </div>
    );
  }
  return (
    <>
      <UnreadProvider>
        <Shell />
      </UnreadProvider>
      <ToastStack />
    </>
  );
}
