import { describe, expect, it } from 'vitest';
import { AGORA_TAB_ACT, TABS, agoraTabOfParam, agoraTabs, ecoTabOfParam, parseRoute, redirectOf, resolveRoute, tabOf } from '../../src/app/lib/navigation.ts';

import { shouldShowTour, tourKey, tourSteps } from '../../src/app/lib/tour.ts';

const r = (hash: string) => resolveRoute(parseRoute(hash));

describe('5 onglets (V6.3)', () => {
  it('Aujourd’hui, Hameau, Économie, Agora, Taverne', () => {
    expect(TABS.map((t) => t.id)).toEqual(['aujourdhui', 'hameau', 'economie', 'agora', 'taverne']);
    for (const t of TABS) expect(t.summary.length).toBeGreaterThan(20);
  });

  it('allume le bon onglet pour chaque écran', () => {
    expect(tabOf('aujourdhui')).toBe('aujourdhui');
    expect(tabOf('agir')).toBe('hameau');
    expect(tabOf('duel')).toBe('agora');
    expect(tabOf('gazette')).toBe('taverne');
    expect(tabOf('compte')).toBeNull();
    expect(tabOf('admin')).toBeNull();
  });
});

describe('Anciennes adresses redirigées (liens des notifications)', () => {
  it('accueil et carte', () => {
    expect(r('')).toEqual({ name: 'aujourdhui', param: null });
    expect(r('#/carte')).toEqual({ name: 'aujourdhui', param: null });
    expect(r('#/inconnu/x')).toEqual({ name: 'aujourdhui', param: null });
  });

  it('notifications de la V4.3 : Taverne, Agora, chuchotements, Gazette, duel, validations', () => {
    expect(r('#/gazette/taverne')).toEqual({ name: 'taverne', param: null });
    expect(r('#/gazette/agora')).toEqual({ name: 'taverne', param: 'agora' });
    expect(r('#/gazette/chuchotements')).toEqual({ name: 'taverne', param: 'chuchotements' });
    expect(r('#/gazette')).toEqual({ name: 'gazette', param: null });
    expect(r('#/duel/abc')).toEqual({ name: 'duel', param: 'abc' });
    expect(r('#/metier')).toEqual({ name: 'agir', param: null });
    expect(r('#/agora')).toEqual({ name: 'agora', param: null });
  });

  it('Métier, Trésor et Agora → Initiatives', () => {
    expect(r('#/metier/fiche')).toEqual({ name: 'compte', param: 'fiche' });
    expect(r('#/metier/journal')).toEqual({ name: 'compte', param: 'journal' });
    expect(r('#/metier/vivres')).toEqual({ name: 'agir', param: 'vivres' });
    expect(r('#/tresor')).toEqual({ name: 'economie', param: null });
    expect(r('#/tresor/registre')).toEqual({ name: 'compte', param: 'registre' });
    expect(r('#/tresor/fournisseurs')).toEqual({ name: 'compte', param: 'fournisseurs' });
    expect(r('#/agora/initiatives')).toEqual({ name: 'agora', param: null });
    expect(r('#/compte')).toEqual({ name: 'compte', param: 'fiche' });
  });

  it('catégories d’actions et Économie regroupées (V8.9)', () => {
    expect(r('#/agir/domaine')).toEqual({ name: 'agir', param: 'moi' });
    expect(r('#/metier/reseaux')).toEqual({ name: 'agir', param: 'chantiers' });
    expect(r('#/agir/candidats')).toEqual({ name: 'agir', param: 'village' });
    expect(r('#/economie/village')).toEqual({ name: 'economie', param: null });
    expect(r('#/economie/nimporte')).toEqual({ name: 'economie', param: null });
    expect(ecoTabOfParam('monde')).toBe('monde');
    expect(ecoTabOfParam(null)).toBe('village');
  });

  it('une adresse nouvelle ne bouge pas', () => {
    for (const h of ['#/aujourdhui', '#/hameau', '#/economie', '#/economie/moi', '#/economie/monde', '#/economie/conquetes', '#/agir', '#/agora/duels', '#/taverne/agora', '#/compte/journal', '#/agir/vivres', '#/admin/sauvegardes']) {
      expect(redirectOf(parseRoute(h))).toBeNull();
    }
  });
});

describe('Sous-onglets de l’Agora débloqués par Acte', () => {
  it('Constitution verrouillée avant l’Acte III, sauf scrutin en cours', () => {
    const act1 = agoraTabs(1, { votes: 2 });
    expect(act1.map((t) => t.id)).toEqual(['votes', 'immigration', 'societes', 'tribunal', 'constitution', 'duels']);
    const c = act1.find((t) => t.id === 'constitution')!;
    expect(c).toMatchObject({ locked: true, unlock: "Ouvre à l'Acte III" });
    expect(c.label).toContain('🔒');
    expect(act1.find((t) => t.id === 'votes')).toMatchObject({ locked: false, badge: 2 });
    expect(agoraTabs(1, { constitution: 1 }).find((t) => t.id === 'constitution')!.locked).toBe(false);
    expect(agoraTabs(3).every((t) => !t.locked)).toBe(true);
    expect(AGORA_TAB_ACT.constitution).toBe(3);
  });

  it('lit le sous-onglet dans l’adresse', () => {
    expect(agoraTabOfParam('duels')).toBe('duels');
    expect(agoraTabOfParam(null)).toBe('votes');
    expect(agoraTabOfParam('nimporte')).toBe('votes');
  });
});

describe('Visite guidée', () => {
  it('bienvenue, un écran par onglet, puis l’avatar ; une fois par joueur', () => {
    const steps = tourSteps();
    expect(steps[0]!.key).toBe('welcome');
    expect(steps.slice(1, 6).map((s) => s.tab)).toEqual(TABS.map((t) => t.id));
    expect(steps.at(-1)!.key).toBe('account');
    expect(steps[0]!.text).toContain('énergie');
    expect(tourKey('p1')).not.toBe(tourKey('p2'));
    expect(shouldShowTour(null)).toBe(true);
    expect(shouldShowTour('vu')).toBe(false);
  });
});
