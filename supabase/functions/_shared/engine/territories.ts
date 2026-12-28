// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/territories.ts
/**
 * Territoires à conquérir [GDD §5.25, V9.1] : géographie et populations **réelles**, vérifiées le 28/12/2026.
 *
 * Sources (rien n'est écrit de mémoire) :
 * - Noms, codes et populations 2025 des comarques : Idescat, API EMEX (`api.idescat.cat/emex/v1`, indicateur
 *   f171, d'après le Cens de població anual de l'INE). La somme des 14 territoires fait 458 226 habitants, soit
 *   la population officielle de la province de Lleida au 1ᵉʳ janvier 2025. Les comarques à cheval sur deux
 *   provinces ne comptent que leurs communes de Lleida (code INE 25…) : 6 pour la Cerdanya, Gósol pour le Berguedà.
 * - Voisinages des comarques : communes limitrophes d'après les contours de l'IGN espagnol (paquet `es-atlas`).
 * - Paroisses d'Andorre : Departament d'Estadística, note A001 du 26/01/2026 (population au 31/12/2025,
 *   total 89 058) ; codes ISO 3166-2 ; voisinages d'après les limites administratives d'OpenStreetMap.
 * - Relief « montagne » : comarques de montagne de la loi catalane 2/1983 (art. 2.2, BOE-A-1983-9111). L'Alta
 *   Ribagorça, créée après cette loi, et l'Andorre sont classées en montagne ; colline / plaine = choix de jeu.
 *
 * On ne garde ici que la géographie : les forces, coûts et tributs sont calculés dans conquest.ts.
 */
import type { TerritoryKind, TerritoryRelief } from './types.ts';

/** Le hameau : point de départ de toutes les conquêtes. */
export const HOME_TERRITORY = 'home';

export interface TerritoryDef {
  /** Code unique : « ES-25-04 » (province INE, comarque Idescat) ou « AD-07 » (ISO 3166-2). */
  id: string;
  name: string;
  /** Avec l'article, dans une phrase : « l'Alt Urgell ». */
  the: string;
  country: 'ES' | 'AD';
  kind: TerritoryKind;
  population: number;
  relief: TerritoryRelief;
  /** Capitale du pays. */
  capital?: boolean;
  /** Territoires qui le touchent. */
  neighbors: readonly string[];
}

export const TERRITORIES: readonly TerritoryDef[] = [
  { id: 'ES-25-04', name: 'Alt Urgell', the: 'l’Alt Urgell', country: 'ES', kind: 'comarca', population: 21477, relief: 'mountain', neighbors: [HOME_TERRITORY, 'ES-25-14', 'ES-25-15', 'ES-25-23', 'ES-25-25', 'ES-25-26', 'ES-25-35', 'AD-04', 'AD-06', 'AD-07', 'AD-08'] },
  { id: 'ES-25-14', name: 'Gósol (Berguedà)', the: 'Gósol', country: 'ES', kind: 'comarca', population: 207, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-35'] },
  { id: 'ES-25-15', name: 'Cerdanya (part de Lleida)', the: 'la Cerdanya de Lleida', country: 'ES', kind: 'comarca', population: 3806, relief: 'mountain', neighbors: ['ES-25-04', 'AD-03', 'AD-08'] },
  { id: 'ES-25-26', name: 'Pallars Sobirà', the: 'le Pallars Sobirà', country: 'ES', kind: 'comarca', population: 7332, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-05', 'ES-25-25', 'ES-25-39', 'AD-04'] },
  { id: 'ES-25-25', name: 'Pallars Jussà', the: 'le Pallars Jussà', country: 'ES', kind: 'comarca', population: 13593, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-05', 'ES-25-23', 'ES-25-26'] },
  { id: 'ES-25-35', name: 'Solsonès', the: 'le Solsonès', country: 'ES', kind: 'comarca', population: 15578, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-14', 'ES-25-23', 'ES-25-32'] },
  { id: 'ES-25-23', name: 'Noguera', the: 'la Noguera', country: 'ES', kind: 'comarca', population: 39957, relief: 'hill', neighbors: ['ES-25-04', 'ES-25-25', 'ES-25-27', 'ES-25-32', 'ES-25-33', 'ES-25-35', 'ES-25-38'] },
  { id: 'ES-25-05', name: 'Alta Ribagorça', the: 'l’Alta Ribagorça', country: 'ES', kind: 'comarca', population: 4051, relief: 'mountain', neighbors: ['ES-25-25', 'ES-25-26', 'ES-25-39'] },
  { id: 'ES-25-39', name: 'Aran', the: 'le Val d’Aran', country: 'ES', kind: 'comarca', population: 10651, relief: 'mountain', neighbors: ['ES-25-05', 'ES-25-26'] },
  { id: 'ES-25-32', name: 'Segarra', the: 'la Segarra', country: 'ES', kind: 'comarca', population: 22853, relief: 'hill', neighbors: ['ES-25-23', 'ES-25-35', 'ES-25-38'] },
  { id: 'ES-25-38', name: 'Urgell', the: 'l’Urgell', country: 'ES', kind: 'comarca', population: 39294, relief: 'plain', neighbors: ['ES-25-18', 'ES-25-23', 'ES-25-27', 'ES-25-32'] },
  { id: 'ES-25-27', name: 'Pla d’Urgell', the: 'le Pla d’Urgell', country: 'ES', kind: 'comarca', population: 38529, relief: 'plain', neighbors: ['ES-25-18', 'ES-25-23', 'ES-25-33', 'ES-25-38'] },
  { id: 'ES-25-18', name: 'Garrigues', the: 'les Garrigues', country: 'ES', kind: 'comarca', population: 19268, relief: 'hill', neighbors: ['ES-25-27', 'ES-25-33', 'ES-25-38'] },
  { id: 'ES-25-33', name: 'Segrià', the: 'le Segrià', country: 'ES', kind: 'comarca', population: 221630, relief: 'plain', neighbors: ['ES-25-18', 'ES-25-23', 'ES-25-27'] },
  { id: 'AD-06', name: 'Sant Julià de Lòria', the: 'Sant Julià de Lòria', country: 'AD', kind: 'parish', population: 10256, relief: 'mountain', neighbors: ['ES-25-04', 'AD-07', 'AD-08'] },
  { id: 'AD-04', name: 'La Massana', the: 'La Massana', country: 'AD', kind: 'parish', population: 12148, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-26', 'AD-03', 'AD-05', 'AD-07', 'AD-08'] },
  { id: 'AD-05', name: 'Ordino', the: 'Ordino', country: 'AD', kind: 'parish', population: 5679, relief: 'mountain', neighbors: ['AD-02', 'AD-04'] },
  { id: 'AD-02', name: 'Canillo', the: 'Canillo', country: 'AD', kind: 'parish', population: 6457, relief: 'mountain', neighbors: ['AD-03', 'AD-05'] },
  { id: 'AD-03', name: 'Encamp', the: 'Encamp', country: 'AD', kind: 'parish', population: 13520, relief: 'mountain', neighbors: ['ES-25-15', 'AD-02', 'AD-04', 'AD-08'] },
  { id: 'AD-08', name: 'Escaldes-Engordany', the: 'Escaldes-Engordany', country: 'AD', kind: 'parish', population: 16162, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-15', 'AD-03', 'AD-04', 'AD-06', 'AD-07'] },
  { id: 'AD-07', name: 'Andorra la Vella', the: 'Andorra la Vella', country: 'AD', kind: 'parish', population: 24836, relief: 'mountain', capital: true, neighbors: ['ES-25-04', 'AD-04', 'AD-06', 'AD-08'] },
];

export const COUNTRY_LABEL: Record<TerritoryDef['country'], { name: string; flag: string }> = {
  ES: { name: 'Espagne', flag: '🇪🇸' },
  AD: { name: 'Andorre', flag: '🇦🇩' },
};

const BY_ID = new Map(TERRITORIES.map((t) => [t.id, t]));

export function findTerritory(id: unknown): TerritoryDef | undefined {
  return typeof id === 'string' ? BY_ID.get(id) : undefined;
}

/**
 * Frontières à franchir depuis le hameau (1 = territoire du hameau), en ne passant que par des
 * territoires tenus. null = hors d'atteinte : aucun territoire tenu ne le touche.
 */
export function territoryDistance(id: string, held: ReadonlySet<string>): number | null {
  const seen = new Set<string>([id]);
  let ring = [id];
  for (let d = 1; ring.length > 0; d++) {
    const next: string[] = [];
    for (const cur of ring) {
      for (const n of BY_ID.get(cur)?.neighbors ?? []) {
        if (n === HOME_TERRITORY) return d;
        if (seen.has(n) || !held.has(n)) continue;
        seen.add(n);
        next.push(n);
      }
    }
    ring = next;
  }
  return null;
}
