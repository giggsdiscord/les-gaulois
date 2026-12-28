// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/territories.ts
/**
 * Territoires à conquérir [GDD §5.25, V9.1 à V9.3] : géographie et populations **réelles**, vérifiées le 28/12/2026.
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
 * - Provinces espagnoles, Ceuta et Melilla (V9.2) : INE, Censo anual de población, table 67988, au 1ᵉʳ janvier 2025
 *   (total national avec Lleida : 49 128 297) ; voisinages d'après les contours IGN (`es-atlas` 0.6.0).
 * - Départements de France métropolitaine (V9.2) : INSEE, populations municipales 2023 (en vigueur au 1ᵉʳ janvier
 *   2026, fichier statistiques/8680726, total 66 165 815) ; noms et articles : Code officiel géographique 2025 ;
 *   voisinages : contours administratifs IGN / Etalab à 100 m.
 * - Frontière franco-espagnole : communes espagnoles à moins de 200 m d'un département français dans ces contours ;
 *   le court contact Lles de Cerdanya – Porta (66) est confirmé par OpenStreetMap.
 * - Relief des provinces et départements : écart type des altitudes réelles (Terrain Tiles, AWS Open Data) :
 *   « montagne » à partir de 300 m d'écart type ou si la moitié est au-dessus de 1 000 m ; « collines » à partir de 100 m.
 * - Liaisons en bateau : lignes régulières de passagers. Baléares (Barcelone, València, Dénia) : Ultima Hora, 04/08/2023 ;
 *   Ceuta (Algésiras) et Melilla (Málaga, Almería, Motril) : contrats de navigation d'intérêt public de l'État ;
 *   Canaries (Cadix, Huelva) : ports de la baie de Cadix (rapport 2024) et de Huelva ; Corse (Marseille, Toulon,
 *   Nice) : obligations de service public de l'Office des transports de la Corse.
 *
 * - Europe et monde (V9.3) : worldTerritories.ts, généré ; sources en tête de scripts/build-world-territories.mjs.
 *
 * On ne garde ici que la géographie : les forces, coûts et tributs sont calculés dans conquest.ts.
 */
import type { TerritoryKind, TerritoryRelief } from './types.ts';
import { SPLIT_COUNTRIES, WORLD_ROWS, WORLD_SEA_ROUTES, ZONE_COUNTRIES, type ZoneId } from './worldTerritories.ts';

/** Le hameau : point de départ de toutes les conquêtes. */
export const HOME_TERRITORY = 'home';

/** Code ISO 3166-1 du pays (XK Kosovo ; XA, XP, XM, XI : petites îles regroupées). */
export type CountryCode = string;

export interface TerritoryDef {
  /** Code unique : « ES-25-04 » (province INE, comarque Idescat), « ES-22 » (province INE), « AD-07 » (ISO 3166-2), « FR-09 » (département INSEE), « DE-BY » (région), « MA » (pays entier). */
  id: string;
  name: string;
  /** Avec l'article, dans une phrase : « l'Alt Urgell ». */
  the: string;
  country: CountryCode;
  kind: TerritoryKind;
  population: number;
  relief: TerritoryRelief;
  /** Capitale du pays (jamais pour un pays entier : il n'y a rien d'autre à prendre). */
  capital?: boolean;
  /** Territoires qui le touchent par la terre (les liaisons en bateau sont dans SEA_ROUTES). */
  neighbors: readonly string[];
}

const NEAR: readonly TerritoryDef[] = [
  { id: 'ES-25-04', name: 'Alt Urgell', the: 'l’Alt Urgell', country: 'ES', kind: 'comarca', population: 21477, relief: 'mountain', neighbors: [HOME_TERRITORY, 'ES-25-14', 'ES-25-15', 'ES-25-23', 'ES-25-25', 'ES-25-26', 'ES-25-35', 'AD-04', 'AD-06', 'AD-07', 'AD-08', 'ES-08'] },
  { id: 'ES-25-14', name: 'Gósol (Berguedà)', the: 'Gósol', country: 'ES', kind: 'comarca', population: 207, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-35', 'ES-08'] },
  { id: 'ES-25-15', name: 'Cerdanya (part de Lleida)', the: 'la Cerdanya de Lleida', country: 'ES', kind: 'comarca', population: 3806, relief: 'mountain', neighbors: ['ES-25-04', 'AD-03', 'AD-08', 'ES-08', 'ES-17', 'FR-66'] },
  { id: 'ES-25-26', name: 'Pallars Sobirà', the: 'le Pallars Sobirà', country: 'ES', kind: 'comarca', population: 7332, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-05', 'ES-25-25', 'ES-25-39', 'AD-04', 'FR-09'] },
  { id: 'ES-25-25', name: 'Pallars Jussà', the: 'le Pallars Jussà', country: 'ES', kind: 'comarca', population: 13593, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-05', 'ES-25-23', 'ES-25-26', 'ES-22'] },
  { id: 'ES-25-35', name: 'Solsonès', the: 'le Solsonès', country: 'ES', kind: 'comarca', population: 15578, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-14', 'ES-25-23', 'ES-25-32', 'ES-08'] },
  { id: 'ES-25-23', name: 'Noguera', the: 'la Noguera', country: 'ES', kind: 'comarca', population: 39957, relief: 'hill', neighbors: ['ES-25-04', 'ES-25-25', 'ES-25-27', 'ES-25-32', 'ES-25-33', 'ES-25-35', 'ES-25-38', 'ES-22'] },
  { id: 'ES-25-05', name: 'Alta Ribagorça', the: 'l’Alta Ribagorça', country: 'ES', kind: 'comarca', population: 4051, relief: 'mountain', neighbors: ['ES-25-25', 'ES-25-26', 'ES-25-39', 'ES-22'] },
  { id: 'ES-25-39', name: 'Aran', the: 'le Val d’Aran', country: 'ES', kind: 'comarca', population: 10651, relief: 'mountain', neighbors: ['ES-25-05', 'ES-25-26', 'ES-22', 'FR-09', 'FR-31'] },
  { id: 'ES-25-32', name: 'Segarra', the: 'la Segarra', country: 'ES', kind: 'comarca', population: 22853, relief: 'hill', neighbors: ['ES-25-23', 'ES-25-35', 'ES-25-38', 'ES-08', 'ES-43'] },
  { id: 'ES-25-38', name: 'Urgell', the: 'l’Urgell', country: 'ES', kind: 'comarca', population: 39294, relief: 'plain', neighbors: ['ES-25-18', 'ES-25-23', 'ES-25-27', 'ES-25-32', 'ES-43'] },
  { id: 'ES-25-27', name: 'Pla d’Urgell', the: 'le Pla d’Urgell', country: 'ES', kind: 'comarca', population: 38529, relief: 'plain', neighbors: ['ES-25-18', 'ES-25-23', 'ES-25-33', 'ES-25-38'] },
  { id: 'ES-25-18', name: 'Garrigues', the: 'les Garrigues', country: 'ES', kind: 'comarca', population: 19268, relief: 'hill', neighbors: ['ES-25-27', 'ES-25-33', 'ES-25-38', 'ES-43'] },
  { id: 'ES-25-33', name: 'Segrià', the: 'le Segrià', country: 'ES', kind: 'comarca', population: 221630, relief: 'plain', neighbors: ['ES-25-18', 'ES-25-23', 'ES-25-27', 'ES-22', 'ES-43', 'ES-50'] },
  { id: 'AD-06', name: 'Sant Julià de Lòria', the: 'Sant Julià de Lòria', country: 'AD', kind: 'parish', population: 10256, relief: 'mountain', neighbors: ['ES-25-04', 'AD-07', 'AD-08'] },
  { id: 'AD-04', name: 'La Massana', the: 'La Massana', country: 'AD', kind: 'parish', population: 12148, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-26', 'AD-03', 'AD-05', 'AD-07', 'AD-08', 'FR-09'] },
  { id: 'AD-05', name: 'Ordino', the: 'Ordino', country: 'AD', kind: 'parish', population: 5679, relief: 'mountain', neighbors: ['AD-02', 'AD-04', 'FR-09'] },
  { id: 'AD-02', name: 'Canillo', the: 'Canillo', country: 'AD', kind: 'parish', population: 6457, relief: 'mountain', neighbors: ['AD-03', 'AD-05', 'FR-09', 'FR-66'] },
  { id: 'AD-03', name: 'Encamp', the: 'Encamp', country: 'AD', kind: 'parish', population: 13520, relief: 'mountain', neighbors: ['ES-25-15', 'AD-02', 'AD-04', 'AD-08', 'FR-66'] },
  { id: 'AD-08', name: 'Escaldes-Engordany', the: 'Escaldes-Engordany', country: 'AD', kind: 'parish', population: 16162, relief: 'mountain', neighbors: ['ES-25-04', 'ES-25-15', 'AD-03', 'AD-04', 'AD-06', 'AD-07'] },
  { id: 'AD-07', name: 'Andorra la Vella', the: 'Andorra la Vella', country: 'AD', kind: 'parish', population: 24836, relief: 'mountain', capital: true, neighbors: ['ES-25-04', 'AD-04', 'AD-06', 'AD-08'] },
  // --- Espagne : provinces et villes autonomes (V9.2) ---
  { id: 'ES-01', name: 'Álava', the: 'la province d’Álava', country: 'ES', kind: 'province', population: 341961, relief: 'hill', neighbors: ['ES-09', 'ES-20', 'ES-26', 'ES-31', 'ES-48'] },
  { id: 'ES-02', name: 'Albacete', the: 'la province d’Albacete', country: 'ES', kind: 'province', population: 390751, relief: 'hill', neighbors: ['ES-03', 'ES-13', 'ES-16', 'ES-18', 'ES-23', 'ES-30', 'ES-46'] },
  { id: 'ES-03', name: 'Alicante', the: 'la province d’Alicante', country: 'ES', kind: 'province', population: 2033566, relief: 'mountain', neighbors: ['ES-02', 'ES-30', 'ES-46'] },
  { id: 'ES-04', name: 'Almería', the: 'la province d’Almería', country: 'ES', kind: 'province', population: 770554, relief: 'mountain', neighbors: ['ES-18', 'ES-30'] },
  { id: 'ES-05', name: 'Ávila', the: 'la province d’Ávila', country: 'ES', kind: 'province', population: 160738, relief: 'mountain', neighbors: ['ES-10', 'ES-28', 'ES-37', 'ES-40', 'ES-45', 'ES-47'] },
  { id: 'ES-06', name: 'Badajoz', the: 'la province de Badajoz', country: 'ES', kind: 'province', population: 665155, relief: 'hill', neighbors: ['ES-10', 'ES-13', 'ES-14', 'ES-21', 'ES-41', 'ES-45'] },
  { id: 'ES-07', name: 'Baléares', the: 'les Baléares', country: 'ES', kind: 'province', population: 1249844, relief: 'hill', neighbors: [] },
  { id: 'ES-08', name: 'Barcelona', the: 'la province de Barcelona', country: 'ES', kind: 'province', population: 5959941, relief: 'mountain', neighbors: ['ES-17', 'ES-25-04', 'ES-25-14', 'ES-25-15', 'ES-25-32', 'ES-25-35', 'ES-43'] },
  { id: 'ES-09', name: 'Burgos', the: 'la province de Burgos', country: 'ES', kind: 'province', population: 362663, relief: 'hill', neighbors: ['ES-01', 'ES-26', 'ES-34', 'ES-39', 'ES-40', 'ES-42', 'ES-47', 'ES-48'] },
  { id: 'ES-10', name: 'Cáceres', the: 'la province de Cáceres', country: 'ES', kind: 'province', population: 388190, relief: 'hill', neighbors: ['ES-05', 'ES-06', 'ES-37', 'ES-45'] },
  { id: 'ES-11', name: 'Cádiz', the: 'la province de Cádiz', country: 'ES', kind: 'province', population: 1261420, relief: 'hill', neighbors: ['ES-21', 'ES-29', 'ES-41'] },
  { id: 'ES-12', name: 'Castellón', the: 'la province de Castellón', country: 'ES', kind: 'province', population: 627620, relief: 'mountain', neighbors: ['ES-43', 'ES-44', 'ES-46'] },
  { id: 'ES-13', name: 'Ciudad Real', the: 'la province de Ciudad Real', country: 'ES', kind: 'province', population: 494848, relief: 'hill', neighbors: ['ES-02', 'ES-06', 'ES-14', 'ES-16', 'ES-23', 'ES-45'] },
  { id: 'ES-14', name: 'Córdoba', the: 'la province de Córdoba', country: 'ES', kind: 'province', population: 773163, relief: 'hill', neighbors: ['ES-06', 'ES-13', 'ES-18', 'ES-23', 'ES-29', 'ES-41'] },
  { id: 'ES-15', name: 'A Coruña', the: 'la province d’A Coruña', country: 'ES', kind: 'province', population: 1135623, relief: 'hill', neighbors: ['ES-27', 'ES-36'] },
  { id: 'ES-16', name: 'Cuenca', the: 'la province de Cuenca', country: 'ES', kind: 'province', population: 199859, relief: 'hill', neighbors: ['ES-02', 'ES-13', 'ES-19', 'ES-28', 'ES-44', 'ES-45', 'ES-46'] },
  { id: 'ES-17', name: 'Girona', the: 'la province de Girona', country: 'ES', kind: 'province', population: 830429, relief: 'mountain', neighbors: ['ES-08', 'ES-25-15', 'FR-66'] },
  { id: 'ES-18', name: 'Granada', the: 'la province de Granada', country: 'ES', kind: 'province', population: 945797, relief: 'mountain', neighbors: ['ES-02', 'ES-04', 'ES-14', 'ES-23', 'ES-29', 'ES-30'] },
  { id: 'ES-19', name: 'Guadalajara', the: 'la province de Guadalajara', country: 'ES', kind: 'province', population: 285839, relief: 'mountain', neighbors: ['ES-16', 'ES-28', 'ES-40', 'ES-42', 'ES-44', 'ES-50'] },
  { id: 'ES-20', name: 'Gipuzkoa', the: 'la province de Gipuzkoa', country: 'ES', kind: 'province', population: 733149, relief: 'hill', neighbors: ['ES-01', 'ES-31', 'ES-48', 'FR-64'] },
  { id: 'ES-21', name: 'Huelva', the: 'la province de Huelva', country: 'ES', kind: 'province', population: 538789, relief: 'hill', neighbors: ['ES-06', 'ES-11', 'ES-41'] },
  { id: 'ES-22', name: 'Huesca', the: 'la province de Huesca', country: 'ES', kind: 'province', population: 230087, relief: 'mountain', neighbors: ['ES-25-05', 'ES-25-23', 'ES-25-25', 'ES-25-33', 'ES-25-39', 'ES-31', 'ES-50', 'FR-31', 'FR-64', 'FR-65'] },
  { id: 'ES-23', name: 'Jaén', the: 'la province de Jaén', country: 'ES', kind: 'province', population: 618143, relief: 'mountain', neighbors: ['ES-02', 'ES-13', 'ES-14', 'ES-18'] },
  { id: 'ES-24', name: 'León', the: 'la province de León', country: 'ES', kind: 'province', population: 448030, relief: 'mountain', neighbors: ['ES-27', 'ES-32', 'ES-33', 'ES-34', 'ES-39', 'ES-47', 'ES-49'] },
  { id: 'ES-26', name: 'La Rioja', the: 'La Rioja', country: 'ES', kind: 'province', population: 326803, relief: 'mountain', neighbors: ['ES-01', 'ES-09', 'ES-31', 'ES-42', 'ES-50'] },
  { id: 'ES-27', name: 'Lugo', the: 'la province de Lugo', country: 'ES', kind: 'province', population: 326022, relief: 'hill', neighbors: ['ES-15', 'ES-24', 'ES-32', 'ES-33', 'ES-36'] },
  { id: 'ES-28', name: 'Madrid', the: 'la province de Madrid', country: 'ES', kind: 'province', population: 7113886, relief: 'hill', capital: true, neighbors: ['ES-05', 'ES-16', 'ES-19', 'ES-40', 'ES-45'] },
  { id: 'ES-29', name: 'Málaga', the: 'la province de Málaga', country: 'ES', kind: 'province', population: 1791183, relief: 'mountain', neighbors: ['ES-11', 'ES-14', 'ES-18', 'ES-41'] },
  { id: 'ES-30', name: 'Murcia', the: 'la province de Murcia', country: 'ES', kind: 'province', population: 1586989, relief: 'mountain', neighbors: ['ES-02', 'ES-03', 'ES-04', 'ES-18'] },
  { id: 'ES-31', name: 'Navarra', the: 'la Navarre', country: 'ES', kind: 'province', population: 683854, relief: 'hill', neighbors: ['ES-01', 'ES-20', 'ES-22', 'ES-26', 'ES-50', 'FR-64'] },
  { id: 'ES-32', name: 'Ourense', the: 'la province d’Ourense', country: 'ES', kind: 'province', population: 305278, relief: 'mountain', neighbors: ['ES-24', 'ES-27', 'ES-36', 'ES-49'] },
  { id: 'ES-33', name: 'Asturias', the: 'les Asturies', country: 'ES', kind: 'province', population: 1015128, relief: 'mountain', neighbors: ['ES-24', 'ES-27', 'ES-39'] },
  { id: 'ES-34', name: 'Palencia', the: 'la province de Palencia', country: 'ES', kind: 'province', population: 158702, relief: 'hill', neighbors: ['ES-09', 'ES-24', 'ES-39', 'ES-47'] },
  { id: 'ES-35', name: 'Las Palmas', the: 'la province de Las Palmas', country: 'ES', kind: 'province', population: 1171547, relief: 'mountain', neighbors: [] },
  { id: 'ES-36', name: 'Pontevedra', the: 'la province de Pontevedra', country: 'ES', kind: 'province', population: 947818, relief: 'hill', neighbors: ['ES-15', 'ES-27', 'ES-32'] },
  { id: 'ES-37', name: 'Salamanca', the: 'la province de Salamanca', country: 'ES', kind: 'province', population: 328446, relief: 'hill', neighbors: ['ES-05', 'ES-10', 'ES-47', 'ES-49'] },
  { id: 'ES-38', name: 'Santa Cruz de Tenerife', the: 'la province de Santa Cruz de Tenerife', country: 'ES', kind: 'province', population: 1087319, relief: 'mountain', neighbors: [] },
  { id: 'ES-39', name: 'Cantabria', the: 'la Cantabrie', country: 'ES', kind: 'province', population: 593623, relief: 'mountain', neighbors: ['ES-09', 'ES-24', 'ES-33', 'ES-34', 'ES-48'] },
  { id: 'ES-40', name: 'Segovia', the: 'la province de Segovia', country: 'ES', kind: 'province', population: 158251, relief: 'hill', neighbors: ['ES-05', 'ES-09', 'ES-19', 'ES-28', 'ES-42', 'ES-47'] },
  { id: 'ES-41', name: 'Sevilla', the: 'la province de Sevilla', country: 'ES', kind: 'province', population: 1977664, relief: 'hill', neighbors: ['ES-06', 'ES-11', 'ES-14', 'ES-21', 'ES-29'] },
  { id: 'ES-42', name: 'Soria', the: 'la province de Soria', country: 'ES', kind: 'province', population: 90183, relief: 'mountain', neighbors: ['ES-09', 'ES-19', 'ES-26', 'ES-40', 'ES-50'] },
  { id: 'ES-43', name: 'Tarragona', the: 'la province de Tarragona', country: 'ES', kind: 'province', population: 875530, relief: 'hill', neighbors: ['ES-08', 'ES-12', 'ES-25-18', 'ES-25-32', 'ES-25-33', 'ES-25-38', 'ES-44', 'ES-50'] },
  { id: 'ES-44', name: 'Teruel', the: 'la province de Teruel', country: 'ES', kind: 'province', population: 136091, relief: 'mountain', neighbors: ['ES-12', 'ES-16', 'ES-19', 'ES-43', 'ES-46', 'ES-50'] },
  { id: 'ES-45', name: 'Toledo', the: 'la province de Toledo', country: 'ES', kind: 'province', population: 755081, relief: 'hill', neighbors: ['ES-05', 'ES-06', 'ES-10', 'ES-13', 'ES-16', 'ES-28'] },
  { id: 'ES-46', name: 'Valencia', the: 'la province de Valencia', country: 'ES', kind: 'province', population: 2763996, relief: 'mountain', neighbors: ['ES-02', 'ES-03', 'ES-12', 'ES-16', 'ES-44'] },
  { id: 'ES-47', name: 'Valladolid', the: 'la province de Valladolid', country: 'ES', kind: 'province', population: 528644, relief: 'plain', neighbors: ['ES-05', 'ES-09', 'ES-24', 'ES-34', 'ES-37', 'ES-40', 'ES-49'] },
  { id: 'ES-48', name: 'Bizkaia', the: 'la province de Bizkaia', country: 'ES', kind: 'province', population: 1167233, relief: 'hill', neighbors: ['ES-01', 'ES-09', 'ES-20', 'ES-39'] },
  { id: 'ES-49', name: 'Zamora', the: 'la province de Zamora', country: 'ES', kind: 'province', population: 165564, relief: 'hill', neighbors: ['ES-24', 'ES-32', 'ES-37', 'ES-47'] },
  { id: 'ES-50', name: 'Zaragoza', the: 'la province de Zaragoza', country: 'ES', kind: 'province', population: 998443, relief: 'hill', neighbors: ['ES-19', 'ES-22', 'ES-25-33', 'ES-26', 'ES-31', 'ES-42', 'ES-43', 'ES-44'] },
  { id: 'ES-51', name: 'Ceuta', the: 'Ceuta', country: 'ES', kind: 'city', population: 83567, relief: 'plain', neighbors: [] },
  { id: 'ES-52', name: 'Melilla', the: 'Melilla', country: 'ES', kind: 'city', population: 87067, relief: 'plain', neighbors: [] },
  // --- France métropolitaine : départements (V9.2) ---
  { id: 'FR-01', name: 'Ain', the: 'l’Ain', country: 'FR', kind: 'department', population: 679344, relief: 'mountain', neighbors: ['FR-38', 'FR-39', 'FR-69', 'FR-71', 'FR-73', 'FR-74'] },
  { id: 'FR-02', name: 'Aisne', the: 'l’Aisne', country: 'FR', kind: 'department', population: 523342, relief: 'plain', neighbors: ['FR-08', 'FR-51', 'FR-59', 'FR-60', 'FR-77', 'FR-80'] },
  { id: 'FR-03', name: 'Allier', the: 'l’Allier', country: 'FR', kind: 'department', population: 333298, relief: 'hill', neighbors: ['FR-18', 'FR-23', 'FR-42', 'FR-58', 'FR-63', 'FR-71'] },
  { id: 'FR-04', name: 'Alpes-de-Haute-Provence', the: 'les Alpes-de-Haute-Provence', country: 'FR', kind: 'department', population: 168054, relief: 'mountain', neighbors: ['FR-05', 'FR-06', 'FR-26', 'FR-83', 'FR-84'] },
  { id: 'FR-05', name: 'Hautes-Alpes', the: 'les Hautes-Alpes', country: 'FR', kind: 'department', population: 143467, relief: 'mountain', neighbors: ['FR-04', 'FR-26', 'FR-38', 'FR-73'] },
  { id: 'FR-06', name: 'Alpes-Maritimes', the: 'les Alpes-Maritimes', country: 'FR', kind: 'department', population: 1128418, relief: 'mountain', neighbors: ['FR-04', 'FR-83'] },
  { id: 'FR-07', name: 'Ardèche', the: 'l’Ardèche', country: 'FR', kind: 'department', population: 334231, relief: 'mountain', neighbors: ['FR-26', 'FR-30', 'FR-38', 'FR-42', 'FR-43', 'FR-48', 'FR-84'] },
  { id: 'FR-08', name: 'Ardennes', the: 'les Ardennes', country: 'FR', kind: 'department', population: 265893, relief: 'plain', neighbors: ['FR-02', 'FR-51', 'FR-55'] },
  { id: 'FR-09', name: 'Ariège', the: 'l’Ariège', country: 'FR', kind: 'department', population: 155722, relief: 'mountain', neighbors: ['AD-02', 'AD-04', 'AD-05', 'ES-25-26', 'ES-25-39', 'FR-11', 'FR-31', 'FR-66'] },
  { id: 'FR-10', name: 'Aube', the: 'l’Aube', country: 'FR', kind: 'department', population: 310447, relief: 'plain', neighbors: ['FR-21', 'FR-51', 'FR-52', 'FR-77', 'FR-89'] },
  { id: 'FR-11', name: 'Aude', the: 'l’Aude', country: 'FR', kind: 'department', population: 379648, relief: 'mountain', neighbors: ['FR-09', 'FR-31', 'FR-34', 'FR-66', 'FR-81'] },
  { id: 'FR-12', name: 'Aveyron', the: 'l’Aveyron', country: 'FR', kind: 'department', population: 279609, relief: 'hill', neighbors: ['FR-15', 'FR-30', 'FR-34', 'FR-46', 'FR-48', 'FR-81', 'FR-82'] },
  { id: 'FR-13', name: 'Bouches-du-Rhône', the: 'les Bouches-du-Rhône', country: 'FR', kind: 'department', population: 2087658, relief: 'hill', neighbors: ['FR-30', 'FR-83', 'FR-84'] },
  { id: 'FR-14', name: 'Calvados', the: 'le Calvados', country: 'FR', kind: 'department', population: 709441, relief: 'plain', neighbors: ['FR-27', 'FR-50', 'FR-61'] },
  { id: 'FR-15', name: 'Cantal', the: 'le Cantal', country: 'FR', kind: 'department', population: 144196, relief: 'hill', neighbors: ['FR-12', 'FR-19', 'FR-43', 'FR-46', 'FR-48', 'FR-63'] },
  { id: 'FR-16', name: 'Charente', the: 'la Charente', country: 'FR', kind: 'department', population: 352683, relief: 'plain', neighbors: ['FR-17', 'FR-24', 'FR-79', 'FR-86', 'FR-87'] },
  { id: 'FR-17', name: 'Charente-Maritime', the: 'la Charente-Maritime', country: 'FR', kind: 'department', population: 672279, relief: 'plain', neighbors: ['FR-16', 'FR-24', 'FR-33', 'FR-79', 'FR-85'] },
  { id: 'FR-18', name: 'Cher', the: 'le Cher', country: 'FR', kind: 'department', population: 298660, relief: 'plain', neighbors: ['FR-03', 'FR-23', 'FR-36', 'FR-41', 'FR-45', 'FR-58'] },
  { id: 'FR-19', name: 'Corrèze', the: 'la Corrèze', country: 'FR', kind: 'department', population: 240826, relief: 'hill', neighbors: ['FR-15', 'FR-23', 'FR-24', 'FR-46', 'FR-63', 'FR-87'] },
  { id: 'FR-21', name: 'Côte-d’Or', the: 'la Côte-d’Or', country: 'FR', kind: 'department', population: 540100, relief: 'hill', neighbors: ['FR-10', 'FR-39', 'FR-52', 'FR-58', 'FR-70', 'FR-71', 'FR-89'] },
  { id: 'FR-22', name: 'Côtes-d’Armor', the: 'les Côtes-d’Armor', country: 'FR', kind: 'department', population: 611859, relief: 'plain', neighbors: ['FR-29', 'FR-35', 'FR-56'] },
  { id: 'FR-23', name: 'Creuse', the: 'la Creuse', country: 'FR', kind: 'department', population: 115527, relief: 'hill', neighbors: ['FR-03', 'FR-18', 'FR-19', 'FR-36', 'FR-63', 'FR-87'] },
  { id: 'FR-24', name: 'Dordogne', the: 'la Dordogne', country: 'FR', kind: 'department', population: 417614, relief: 'plain', neighbors: ['FR-16', 'FR-17', 'FR-19', 'FR-33', 'FR-46', 'FR-47', 'FR-87'] },
  { id: 'FR-25', name: 'Doubs', the: 'le Doubs', country: 'FR', kind: 'department', population: 547163, relief: 'hill', neighbors: ['FR-39', 'FR-70', 'FR-90'] },
  { id: 'FR-26', name: 'Drôme', the: 'la Drôme', country: 'FR', kind: 'department', population: 524207, relief: 'mountain', neighbors: ['FR-04', 'FR-05', 'FR-07', 'FR-38', 'FR-84'] },
  { id: 'FR-27', name: 'Eure', the: 'l’Eure', country: 'FR', kind: 'department', population: 602714, relief: 'plain', neighbors: ['FR-14', 'FR-28', 'FR-60', 'FR-61', 'FR-76', 'FR-78', 'FR-95'] },
  { id: 'FR-28', name: 'Eure-et-Loir', the: 'Eure-et-Loir', country: 'FR', kind: 'department', population: 433129, relief: 'plain', neighbors: ['FR-27', 'FR-41', 'FR-45', 'FR-61', 'FR-72', 'FR-78', 'FR-91'] },
  { id: 'FR-29', name: 'Finistère', the: 'le Finistère', country: 'FR', kind: 'department', population: 933455, relief: 'plain', neighbors: ['FR-22', 'FR-56'] },
  { id: 'FR-2A', name: 'Corse-du-Sud', the: 'la Corse-du-Sud', country: 'FR', kind: 'department', population: 168306, relief: 'mountain', neighbors: ['FR-2B'] },
  { id: 'FR-2B', name: 'Haute-Corse', the: 'la Haute-Corse', country: 'FR', kind: 'department', population: 187180, relief: 'mountain', neighbors: ['FR-2A'] },
  { id: 'FR-30', name: 'Gard', the: 'le Gard', country: 'FR', kind: 'department', population: 770940, relief: 'hill', neighbors: ['FR-07', 'FR-12', 'FR-13', 'FR-34', 'FR-48', 'FR-84'] },
  { id: 'FR-31', name: 'Haute-Garonne', the: 'la Haute-Garonne', country: 'FR', kind: 'department', population: 1471468, relief: 'mountain', neighbors: ['ES-22', 'ES-25-39', 'FR-09', 'FR-11', 'FR-32', 'FR-65', 'FR-81', 'FR-82'] },
  { id: 'FR-32', name: 'Gers', the: 'le Gers', country: 'FR', kind: 'department', population: 192645, relief: 'plain', neighbors: ['FR-31', 'FR-40', 'FR-47', 'FR-64', 'FR-65', 'FR-82'] },
  { id: 'FR-33', name: 'Gironde', the: 'la Gironde', country: 'FR', kind: 'department', population: 1690493, relief: 'plain', neighbors: ['FR-17', 'FR-24', 'FR-40', 'FR-47'] },
  { id: 'FR-34', name: 'Hérault', the: 'l’Hérault', country: 'FR', kind: 'department', population: 1230289, relief: 'hill', neighbors: ['FR-11', 'FR-12', 'FR-30', 'FR-81'] },
  { id: 'FR-35', name: 'Ille-et-Vilaine', the: 'Ille-et-Vilaine', country: 'FR', kind: 'department', population: 1120666, relief: 'plain', neighbors: ['FR-22', 'FR-44', 'FR-49', 'FR-50', 'FR-53', 'FR-56'] },
  { id: 'FR-36', name: 'Indre', the: 'l’Indre', country: 'FR', kind: 'department', population: 216069, relief: 'plain', neighbors: ['FR-18', 'FR-23', 'FR-37', 'FR-41', 'FR-86', 'FR-87'] },
  { id: 'FR-37', name: 'Indre-et-Loire', the: 'Indre-et-Loire', country: 'FR', kind: 'department', population: 619362, relief: 'plain', neighbors: ['FR-36', 'FR-41', 'FR-49', 'FR-72', 'FR-86'] },
  { id: 'FR-38', name: 'Isère', the: 'l’Isère', country: 'FR', kind: 'department', population: 1298990, relief: 'mountain', neighbors: ['FR-01', 'FR-05', 'FR-07', 'FR-26', 'FR-42', 'FR-69', 'FR-73'] },
  { id: 'FR-39', name: 'Jura', the: 'le Jura', country: 'FR', kind: 'department', population: 257973, relief: 'hill', neighbors: ['FR-01', 'FR-21', 'FR-25', 'FR-70', 'FR-71'] },
  { id: 'FR-40', name: 'Landes', the: 'les Landes', country: 'FR', kind: 'department', population: 433570, relief: 'plain', neighbors: ['FR-32', 'FR-33', 'FR-47', 'FR-64'] },
  { id: 'FR-41', name: 'Loir-et-Cher', the: 'le Loir-et-Cher', country: 'FR', kind: 'department', population: 328543, relief: 'plain', neighbors: ['FR-18', 'FR-28', 'FR-36', 'FR-37', 'FR-45', 'FR-72'] },
  { id: 'FR-42', name: 'Loire', the: 'la Loire', country: 'FR', kind: 'department', population: 774133, relief: 'hill', neighbors: ['FR-03', 'FR-07', 'FR-38', 'FR-43', 'FR-63', 'FR-69', 'FR-71'] },
  { id: 'FR-43', name: 'Haute-Loire', the: 'la Haute-Loire', country: 'FR', kind: 'department', population: 228654, relief: 'hill', neighbors: ['FR-07', 'FR-15', 'FR-42', 'FR-48', 'FR-63'] },
  { id: 'FR-44', name: 'Loire-Atlantique', the: 'la Loire-Atlantique', country: 'FR', kind: 'department', population: 1487570, relief: 'plain', neighbors: ['FR-35', 'FR-49', 'FR-56', 'FR-85'] },
  { id: 'FR-45', name: 'Loiret', the: 'le Loiret', country: 'FR', kind: 'department', population: 691268, relief: 'plain', neighbors: ['FR-18', 'FR-28', 'FR-41', 'FR-58', 'FR-77', 'FR-89', 'FR-91'] },
  { id: 'FR-46', name: 'Lot', the: 'le Lot', country: 'FR', kind: 'department', population: 176473, relief: 'hill', neighbors: ['FR-12', 'FR-15', 'FR-19', 'FR-24', 'FR-47', 'FR-82'] },
  { id: 'FR-47', name: 'Lot-et-Garonne', the: 'le Lot-et-Garonne', country: 'FR', kind: 'department', population: 333602, relief: 'plain', neighbors: ['FR-24', 'FR-32', 'FR-33', 'FR-40', 'FR-46', 'FR-82'] },
  { id: 'FR-48', name: 'Lozère', the: 'la Lozère', country: 'FR', kind: 'department', population: 76486, relief: 'mountain', neighbors: ['FR-07', 'FR-12', 'FR-15', 'FR-30', 'FR-43'] },
  { id: 'FR-49', name: 'Maine-et-Loire', the: 'Maine-et-Loire', country: 'FR', kind: 'department', population: 833776, relief: 'plain', neighbors: ['FR-35', 'FR-37', 'FR-44', 'FR-53', 'FR-72', 'FR-79', 'FR-85', 'FR-86'] },
  { id: 'FR-50', name: 'Manche', the: 'la Manche', country: 'FR', kind: 'department', population: 497522, relief: 'plain', neighbors: ['FR-14', 'FR-35', 'FR-53', 'FR-61'] },
  { id: 'FR-51', name: 'Marne', the: 'la Marne', country: 'FR', kind: 'department', population: 563076, relief: 'plain', neighbors: ['FR-02', 'FR-08', 'FR-10', 'FR-52', 'FR-55', 'FR-77'] },
  { id: 'FR-52', name: 'Haute-Marne', the: 'la Haute-Marne', country: 'FR', kind: 'department', population: 168331, relief: 'plain', neighbors: ['FR-10', 'FR-21', 'FR-51', 'FR-55', 'FR-70', 'FR-88'] },
  { id: 'FR-53', name: 'Mayenne', the: 'la Mayenne', country: 'FR', kind: 'department', population: 305468, relief: 'plain', neighbors: ['FR-35', 'FR-49', 'FR-50', 'FR-61', 'FR-72'] },
  { id: 'FR-54', name: 'Meurthe-et-Moselle', the: 'Meurthe-et-Moselle', country: 'FR', kind: 'department', population: 732236, relief: 'plain', neighbors: ['FR-55', 'FR-57', 'FR-67', 'FR-88'] },
  { id: 'FR-55', name: 'Meuse', the: 'la Meuse', country: 'FR', kind: 'department', population: 180290, relief: 'plain', neighbors: ['FR-08', 'FR-51', 'FR-52', 'FR-54', 'FR-88'] },
  { id: 'FR-56', name: 'Morbihan', the: 'le Morbihan', country: 'FR', kind: 'department', population: 783390, relief: 'plain', neighbors: ['FR-22', 'FR-29', 'FR-35', 'FR-44'] },
  { id: 'FR-57', name: 'Moselle', the: 'la Moselle', country: 'FR', kind: 'department', population: 1051309, relief: 'plain', neighbors: ['FR-54', 'FR-67'] },
  { id: 'FR-58', name: 'Nièvre', the: 'la Nièvre', country: 'FR', kind: 'department', population: 201417, relief: 'hill', neighbors: ['FR-03', 'FR-18', 'FR-21', 'FR-45', 'FR-71', 'FR-89'] },
  { id: 'FR-59', name: 'Nord', the: 'le Nord', country: 'FR', kind: 'department', population: 2615635, relief: 'plain', neighbors: ['FR-02', 'FR-62', 'FR-80'] },
  { id: 'FR-60', name: 'Oise', the: 'l’Oise', country: 'FR', kind: 'department', population: 829899, relief: 'plain', neighbors: ['FR-02', 'FR-27', 'FR-76', 'FR-77', 'FR-80', 'FR-95'] },
  { id: 'FR-61', name: 'Orne', the: 'l’Orne', country: 'FR', kind: 'department', population: 275201, relief: 'plain', neighbors: ['FR-14', 'FR-27', 'FR-28', 'FR-50', 'FR-53', 'FR-72'] },
  { id: 'FR-62', name: 'Pas-de-Calais', the: 'le Pas-de-Calais', country: 'FR', kind: 'department', population: 1457905, relief: 'plain', neighbors: ['FR-59', 'FR-80'] },
  { id: 'FR-63', name: 'Puy-de-Dôme', the: 'le Puy-de-Dôme', country: 'FR', kind: 'department', population: 664453, relief: 'hill', neighbors: ['FR-03', 'FR-15', 'FR-19', 'FR-23', 'FR-42', 'FR-43'] },
  { id: 'FR-64', name: 'Pyrénées-Atlantiques', the: 'les Pyrénées-Atlantiques', country: 'FR', kind: 'department', population: 706564, relief: 'mountain', neighbors: ['ES-20', 'ES-22', 'ES-31', 'FR-32', 'FR-40', 'FR-65'] },
  { id: 'FR-65', name: 'Hautes-Pyrénées', the: 'les Hautes-Pyrénées', country: 'FR', kind: 'department', population: 231349, relief: 'mountain', neighbors: ['ES-22', 'FR-31', 'FR-32', 'FR-64'] },
  { id: 'FR-66', name: 'Pyrénées-Orientales', the: 'les Pyrénées-Orientales', country: 'FR', kind: 'department', population: 496855, relief: 'mountain', neighbors: ['AD-02', 'AD-03', 'ES-17', 'ES-25-15', 'FR-09', 'FR-11'] },
  { id: 'FR-67', name: 'Bas-Rhin', the: 'le Bas-Rhin', country: 'FR', kind: 'department', population: 1163810, relief: 'hill', neighbors: ['FR-54', 'FR-57', 'FR-68', 'FR-88'] },
  { id: 'FR-68', name: 'Haut-Rhin', the: 'le Haut-Rhin', country: 'FR', kind: 'department', population: 770738, relief: 'hill', neighbors: ['FR-67', 'FR-88', 'FR-90'] },
  { id: 'FR-69', name: 'Rhône', the: 'le Rhône', country: 'FR', kind: 'department', population: 1914667, relief: 'hill', neighbors: ['FR-01', 'FR-38', 'FR-42', 'FR-71'] },
  { id: 'FR-70', name: 'Haute-Saône', the: 'la Haute-Saône', country: 'FR', kind: 'department', population: 233185, relief: 'hill', neighbors: ['FR-21', 'FR-25', 'FR-39', 'FR-52', 'FR-88', 'FR-90'] },
  { id: 'FR-71', name: 'Saône-et-Loire', the: 'Saône-et-Loire', country: 'FR', kind: 'department', population: 550310, relief: 'hill', neighbors: ['FR-01', 'FR-03', 'FR-21', 'FR-39', 'FR-42', 'FR-58', 'FR-69'] },
  { id: 'FR-72', name: 'Sarthe', the: 'la Sarthe', country: 'FR', kind: 'department', population: 566733, relief: 'plain', neighbors: ['FR-28', 'FR-37', 'FR-41', 'FR-49', 'FR-53', 'FR-61'] },
  { id: 'FR-73', name: 'Savoie', the: 'la Savoie', country: 'FR', kind: 'department', population: 448226, relief: 'mountain', neighbors: ['FR-01', 'FR-05', 'FR-38', 'FR-74'] },
  { id: 'FR-74', name: 'Haute-Savoie', the: 'la Haute-Savoie', country: 'FR', kind: 'department', population: 861158, relief: 'mountain', neighbors: ['FR-01', 'FR-73'] },
  { id: 'FR-75', name: 'Paris', the: 'Paris', country: 'FR', kind: 'department', population: 2103778, relief: 'plain', capital: true, neighbors: ['FR-92', 'FR-93', 'FR-94'] },
  { id: 'FR-76', name: 'Seine-Maritime', the: 'la Seine-Maritime', country: 'FR', kind: 'department', population: 1260964, relief: 'plain', neighbors: ['FR-27', 'FR-60', 'FR-80'] },
  { id: 'FR-77', name: 'Seine-et-Marne', the: 'Seine-et-Marne', country: 'FR', kind: 'department', population: 1468108, relief: 'plain', neighbors: ['FR-02', 'FR-10', 'FR-45', 'FR-51', 'FR-60', 'FR-89', 'FR-91', 'FR-93', 'FR-94', 'FR-95'] },
  { id: 'FR-78', name: 'Yvelines', the: 'les Yvelines', country: 'FR', kind: 'department', population: 1485086, relief: 'plain', neighbors: ['FR-27', 'FR-28', 'FR-91', 'FR-92', 'FR-95'] },
  { id: 'FR-79', name: 'Deux-Sèvres', the: 'les Deux-Sèvres', country: 'FR', kind: 'department', population: 375229, relief: 'plain', neighbors: ['FR-16', 'FR-17', 'FR-49', 'FR-85', 'FR-86'] },
  { id: 'FR-80', name: 'Somme', the: 'la Somme', country: 'FR', kind: 'department', population: 565413, relief: 'plain', neighbors: ['FR-02', 'FR-59', 'FR-60', 'FR-62', 'FR-76'] },
  { id: 'FR-81', name: 'Tarn', the: 'le Tarn', country: 'FR', kind: 'department', population: 397352, relief: 'hill', neighbors: ['FR-11', 'FR-12', 'FR-31', 'FR-34', 'FR-82'] },
  { id: 'FR-82', name: 'Tarn-et-Garonne', the: 'le Tarn-et-Garonne', country: 'FR', kind: 'department', population: 265817, relief: 'plain', neighbors: ['FR-12', 'FR-31', 'FR-32', 'FR-46', 'FR-47', 'FR-81'] },
  { id: 'FR-83', name: 'Var', the: 'le Var', country: 'FR', kind: 'department', population: 1119307, relief: 'hill', neighbors: ['FR-04', 'FR-06', 'FR-13', 'FR-84'] },
  { id: 'FR-84', name: 'Vaucluse', the: 'le Vaucluse', country: 'FR', kind: 'department', population: 572056, relief: 'hill', neighbors: ['FR-04', 'FR-07', 'FR-13', 'FR-26', 'FR-30', 'FR-83'] },
  { id: 'FR-85', name: 'Vendée', the: 'la Vendée', country: 'FR', kind: 'department', population: 713609, relief: 'plain', neighbors: ['FR-17', 'FR-44', 'FR-49', 'FR-79'] },
  { id: 'FR-86', name: 'Vienne', the: 'la Vienne', country: 'FR', kind: 'department', population: 438897, relief: 'plain', neighbors: ['FR-16', 'FR-36', 'FR-37', 'FR-49', 'FR-79', 'FR-87'] },
  { id: 'FR-87', name: 'Haute-Vienne', the: 'la Haute-Vienne', country: 'FR', kind: 'department', population: 373167, relief: 'plain', neighbors: ['FR-16', 'FR-19', 'FR-23', 'FR-24', 'FR-36', 'FR-86'] },
  { id: 'FR-88', name: 'Vosges', the: 'les Vosges', country: 'FR', kind: 'department', population: 357248, relief: 'hill', neighbors: ['FR-52', 'FR-54', 'FR-55', 'FR-67', 'FR-68', 'FR-70', 'FR-90'] },
  { id: 'FR-89', name: 'Yonne', the: 'l’Yonne', country: 'FR', kind: 'department', population: 332267, relief: 'plain', neighbors: ['FR-10', 'FR-21', 'FR-45', 'FR-58', 'FR-77'] },
  { id: 'FR-90', name: 'Territoire de Belfort', the: 'le Territoire de Belfort', country: 'FR', kind: 'department', population: 140255, relief: 'hill', neighbors: ['FR-25', 'FR-68', 'FR-70', 'FR-88'] },
  { id: 'FR-91', name: 'Essonne', the: 'l’Essonne', country: 'FR', kind: 'department', population: 1338485, relief: 'plain', neighbors: ['FR-28', 'FR-45', 'FR-77', 'FR-78', 'FR-92', 'FR-94'] },
  { id: 'FR-92', name: 'Hauts-de-Seine', the: 'les Hauts-de-Seine', country: 'FR', kind: 'department', population: 1654712, relief: 'plain', neighbors: ['FR-75', 'FR-78', 'FR-91', 'FR-93', 'FR-94', 'FR-95'] },
  { id: 'FR-93', name: 'Seine-Saint-Denis', the: 'la Seine-Saint-Denis', country: 'FR', kind: 'department', population: 1704316, relief: 'plain', neighbors: ['FR-75', 'FR-77', 'FR-92', 'FR-94', 'FR-95'] },
  { id: 'FR-94', name: 'Val-de-Marne', the: 'le Val-de-Marne', country: 'FR', kind: 'department', population: 1426929, relief: 'plain', neighbors: ['FR-75', 'FR-77', 'FR-91', 'FR-92', 'FR-93'] },
  { id: 'FR-95', name: 'Val-d’Oise', the: 'le Val-d’Oise', country: 'FR', kind: 'department', population: 1281653, relief: 'plain', neighbors: ['FR-27', 'FR-60', 'FR-77', 'FR-78', 'FR-92', 'FR-93'] },
];

const RELIEF: Record<'p' | 'h' | 'm', TerritoryRelief> = { p: 'plain', h: 'hill', m: 'mountain' };
const WORLD: readonly TerritoryDef[] = WORLD_ROWS.map(([id, name, the, population, relief, capital, neighbors]) => {
  const country = id.split('-')[0]!;
  const whole = !SPLIT_COUNTRIES[country];
  return {
    id, name, the, country, kind: whole ? 'country' : 'region', population, relief: RELIEF[relief],
    ...(capital && !whole ? { capital: true } : {}), neighbors: neighbors ? neighbors.split(' ') : [],
  };
});
/** Voisins étrangers des territoires d'Espagne et de France, lus dans les lignes du monde (voisinages réciproques). */
const ABROAD = new Map<string, string[]>();
for (const w of WORLD) for (const n of w.neighbors) ABROAD.set(n, [...(ABROAD.get(n) ?? []), w.id]);

export const TERRITORIES: readonly TerritoryDef[] = [
  ...NEAR.map((t) => (ABROAD.has(t.id) ? { ...t, neighbors: [...t.neighbors, ...ABROAD.get(t.id)!] } : t)),
  ...WORLD,
];

/** Drapeau calculé depuis le code du pays ; une île pour les groupes d'îles. */
const flagOf = (code: string) => (/^X[^K]/.test(code) ? '🏝️' : String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))));
export const COUNTRY_LABEL: Readonly<Record<CountryCode, { name: string; flag: string }>> = Object.fromEntries([
  ['ES', 'Espagne'], ['AD', 'Andorre'], ['FR', 'France'],
  ...Object.entries(SPLIT_COUNTRIES),
  ...WORLD.filter((t) => t.kind === 'country').map((t) => [t.id, t.name]),
].map(([code, name]) => [code!, { name: name!, flag: flagOf(code!) }]));

/** Parties du monde, de la plus proche à la plus lointaine. */
export const ZONES: readonly { id: ZoneId; label: string }[] = [
  { id: 'home', label: 'Espagne, Andorre, France' },
  { id: 'we', label: 'Europe de l’Ouest' },
  { id: 'se', label: 'Europe du Sud' },
  { id: 'ne', label: 'Europe du Nord et de l’Est' },
  { id: 'me', label: 'Maghreb et Moyen-Orient' },
  { id: 'af', label: 'Afrique' },
  { id: 'as', label: 'Asie' },
  { id: 'na', label: 'Amérique du Nord' },
  { id: 'sa', label: 'Amérique du Sud' },
  { id: 'oc', label: 'Océanie' },
];
const ZONE_BY_COUNTRY = new Map(ZONES.flatMap(({ id }) => ZONE_COUNTRIES[id].split(' ').map((c) => [c, id] as const)));
export const zoneOf = (country: CountryCode): ZoneId => ZONE_BY_COUNTRY.get(country) ?? 'oc';

const BY_COUNTRY = new Map<CountryCode, TerritoryDef[]>();
for (const t of TERRITORIES) BY_COUNTRY.set(t.country, [...(BY_COUNTRY.get(t.country) ?? []), t]);
export const countryTerritories = (country: CountryCode): readonly TerritoryDef[] => BY_COUNTRY.get(country) ?? [];

const BY_ID = new Map(TERRITORIES.map((t) => [t.id, t]));

export function findTerritory(id: unknown): TerritoryDef | undefined {
  return typeof id === 'string' ? BY_ID.get(id) : undefined;
}

/** Liaisons maritimes : un port tenu et des bateaux permettent de passer (dans les deux sens). */
export interface SeaRoute {
  ports: readonly [string, string];
  /** Bateaux nécessaires pour débarquer. */
  ships: number;
}
const route = (from: readonly string[], to: readonly string[], ships: number): SeaRoute[] => from.flatMap((a) => to.map((b) => ({ ports: [a, b] as const, ships })));
export const SEA_ROUTES: readonly SeaRoute[] = [
  ...route(['ES-08', 'ES-46', 'ES-03'], ['ES-07'], 1),
  ...route(['ES-11'], ['ES-51'], 1),
  ...route(['ES-29', 'ES-04', 'ES-18'], ['ES-52'], 1),
  ...route(['ES-11', 'ES-21'], ['ES-35', 'ES-38'], 2),
  ...route(['ES-35'], ['ES-38'], 1),
  ...route(['FR-13', 'FR-83', 'FR-06'], ['FR-2A', 'FR-2B'], 1),
  ...WORLD_SEA_ROUTES.map(([a, b, ships]) => ({ ports: [a, b] as const, ships })),
];

const SEA = new Map<string, { to: string; ships: number }[]>();
for (const { ports: [a, b], ships } of SEA_ROUTES) {
  SEA.set(a, [...(SEA.get(a) ?? []), { to: b, ships }]);
  SEA.set(b, [...(SEA.get(b) ?? []), { to: a, ships }]);
}
/** Traversées possibles depuis un territoire. */
export const seaLinks = (id: string): readonly { to: string; ships: number }[] => SEA.get(id) ?? [];

/** Un port tenu permet d'acheter des bateaux. */
export const holdsPort = (held: Iterable<string>): boolean => [...held].some((id) => SEA.has(id));

/** Bateaux nécessaires pour attaquer : 0 si un territoire tenu (ou le hameau) le touche par la terre. */
export function shipsNeeded(def: TerritoryDef, held: ReadonlySet<string>): number {
  if (def.neighbors.some((n) => n === HOME_TERRITORY || held.has(n))) return 0;
  const links = seaLinks(def.id).filter((l) => held.has(l.to));
  return links.length > 0 ? Math.min(...links.map((l) => l.ships)) : 0;
}

/** Sur la ligne de front : au moins un voisin par la terre n'est pas à nous. */
export function isFront(def: TerritoryDef, held: ReadonlySet<string>): boolean {
  return def.neighbors.some((n) => n !== HOME_TERRITORY && !held.has(n));
}

/** Collé au hameau (Alt Urgell) : ni garnison, ni contre-attaque. */
export const isHomeland = (def: TerritoryDef): boolean => def.neighbors.includes(HOME_TERRITORY);

/**
 * Frontières à franchir depuis le hameau (1 = territoire du hameau), en ne passant que par des
 * territoires tenus, par la terre ou par une liaison maritime. Contient les territoires tenus encore
 * reliés au hameau et ceux qu'on peut attaquer ; un territoire tenu absent est coupé du hameau.
 */
const SUPPLY = new WeakMap<ReadonlySet<string>, { size: number; map: Map<string, number> }>();
export function supplyMap(held: ReadonlySet<string>): ReadonlyMap<string, number> {
  // Relu des dizaines de fois par nuit pour le même ensemble
  const known = SUPPLY.get(held);
  if (known?.size === held.size) return known.map;
  const out = new Map<string, number>();
  let ring = TERRITORIES.filter(isHomeland).map((t) => t.id);
  for (let d = 1; ring.length > 0; d++) {
    for (const id of ring) out.set(id, d);
    const next = new Set<string>();
    for (const id of ring) {
      if (!held.has(id)) continue;
      for (const n of [...BY_ID.get(id)!.neighbors, ...seaLinks(id).map((l) => l.to)]) if (n !== HOME_TERRITORY && !out.has(n)) next.add(n);
    }
    ring = [...next];
  }
  SUPPLY.set(held, { size: held.size, map: out });
  return out;
}

/** Distance d'un seul territoire ; null = hors d'atteinte. */
export const territoryDistance = (id: string, held: ReadonlySet<string>): number | null => supplyMap(held).get(id) ?? null;

// ---------------------------------------------------------------------------
// Pays : compte en provinces, départements ou paroisses (la province de Lleida compte pour une)
// ---------------------------------------------------------------------------
export const LLEIDA = 'ES-25-';
const LLEIDA_ALL = countryTerritories('ES').filter((t) => t.id.startsWith(LLEIDA));
const COMARCAS = LLEIDA_ALL.length;
const weight = (t: TerritoryDef) => (t.id.startsWith(LLEIDA) ? 1 / COMARCAS : 1);

/** Part d'un pays déjà tenue, de 0 à 1. */
export function countryShare(country: CountryCode, held: ReadonlySet<string>): number {
  let own = 0;
  let total = 0;
  for (const t of countryTerritories(country)) {
    total += weight(t);
    if (held.has(t.id)) own += weight(t);
  }
  return Math.min(1, own / total);
}

/** Part tenue de la province de Lleida, conquise comarque par comarque. */
export const lleidaShare = (held: ReadonlySet<string>): number => LLEIDA_ALL.filter((t) => held.has(t.id)).length / COMARCAS;

// ---------------------------------------------------------------------------
// Contrôle du monde (V9.3) : part de la population mondiale
// ---------------------------------------------------------------------------
export const WORLD_POPULATION = TERRITORIES.reduce((n, t) => n + t.population, 0);
/** Part de la population mondiale sur nos terres, de 0 à 1. */
export const worldShare = (held: ReadonlySet<string>): number => TERRITORIES.reduce((n, t) => n + (held.has(t.id) ? t.population : 0), 0) / WORLD_POPULATION;
