/**
 * Pages du menu du compte (V6.3, #/compte/<page>) : Ma fiche, Mon journal, Fournisseurs, Registres.
 * Ouvertes au besoin depuis l'avatar de l'en-tête, hors de la barre des 5 onglets.
 */
import { Tabs } from '../components/ui.tsx';
import { ACCOUNT_PAGES, type AccountPage } from '../lib/navigation.ts';
import { navigate, useRoute } from '../lib/router.ts';
import { Ledger, Suppliers } from './EconomyScreen.tsx';
import { JournalPanel, ProfilePanel } from './JobScreen.tsx';

const LABEL: Record<AccountPage, string> = { fiche: 'Ma fiche', journal: 'Journal', fournisseurs: 'Fournisseurs', registre: 'Registres' };

export function AccountScreen() {
  const route = useRoute();
  const page: AccountPage = (ACCOUNT_PAGES as readonly string[]).includes(route.param ?? '') ? (route.param as AccountPage) : 'fiche';
  return (
    <div>
      <Tabs<AccountPage> value={page} onChange={(p) => navigate('compte', p, { replace: true })} tabs={ACCOUNT_PAGES.map((id) => ({ id, label: LABEL[id] }))} />
      {page === 'fiche' && <ProfilePanel />}
      {page === 'journal' && <JournalPanel />}
      {page === 'fournisseurs' && <Suppliers />}
      {page === 'registre' && <Ledger />}
    </div>
  );
}
