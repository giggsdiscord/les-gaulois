/**
 * Gestion automatique (V6.4) côté interface : pour chaque domaine (résidents, chauffage, entretien),
 * l'état du réglage, ce que la nuit prochaine fera (mêmes calculs que le moteur : `planAutoPosts`,
 * `planAutoWood`, `wornStructures`) et le bilan de la nuit dernière (`life.auto_last`).
 * Pur (aucun DOM) : testé dans tests/app/autopilot.test.ts.
 */
import { autoEnabled, constants as C, lifeOf, planAutoPosts, planAutoWood, wornStructures, type GameSnapshot } from '../engine.ts';
import type { GameData } from '../api/types.ts';
import { eur } from './format.ts';

export interface AutoDomainView {
  def: C.AutoDomainDef;
  on: boolean;
  /** Ce que la nuit prochaine fera (ou ferait si c'était automatique). */
  tonight: string;
}

export interface AutopilotView {
  domains: AutoDomainView[];
  /** Domaines gérés automatiquement. */
  autoCount: number;
  /** Bilan de la nuit dernière, en phrases (vide : rien à signaler). */
  lastNight: string[];
  summary: string;
}

export type AutopilotData = Pick<GameData, 'village' | 'players' | 'migrants' | 'structures'>;

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export function autopilotView(data: AutopilotData): AutopilotView {
  const s = { village: data.village, players: data.players, migrants: data.migrants, structures: data.structures, children: [] } as unknown as GameSnapshot;
  const v = s.village;
  const posts = planAutoPosts(s);
  const wood = planAutoWood(s);
  const worn = wornStructures(s, C.AUTO_UPKEEP_BELOW)[0];
  const label = (code: string) => C.WORK_POSTS.find((p) => p.code === code)?.label.toLowerCase() ?? code;

  const tonight: Record<C.AutoDomain, string> = {
    residents: posts.length === 0 ? 'Aucun résident sans poste.' : `${plural(posts.length, 'résident sans poste ira', 'résidents sans poste iront')} : ${[...new Set(posts.map((p) => label(p.post)))].join(', ')}.`,
    heating:
      wood.missing === 0
        ? 'Assez de bois pour chauffer cette nuit.'
        : wood.bought === wood.missing
          ? `Il manque ${plural(wood.missing, 'stère', 'stères')} : achat de ${eur(wood.eur)} sur la caisse.`
          : `Il manque ${plural(wood.missing, 'stère', 'stères')} et la caisse n'en paie que ${wood.bought} : coupez du bois !`,
    upkeep: !worn
      ? `Aucune bâtisse sous ${C.AUTO_UPKEEP_BELOW} %.`
      : v.stone_stock < C.MAINTAIN_STONE || v.iron_stock < C.MAINTAIN_IRON
        ? `« ${worn.name} » (${worn.condition_pct} %) attend ${C.MAINTAIN_STONE} pierres et ${C.MAINTAIN_IRON} fer.`
        : `« ${worn.name} » (${worn.condition_pct} %) : +${C.AUTO_UPKEEP_POINTS} % cette nuit.`,
  };
  const domains = C.AUTO_DOMAINS.map((def) => ({ def, on: autoEnabled(v, def.id), tonight: tonight[def.id] }));

  const last = lifeOf(v).auto_last;
  const lastNight: string[] = [];
  if (last) {
    if (last.assigned.length > 0) lastNight.push(`🧑‍🌾 Mis au travail : ${last.assigned.map((a) => `${a.name} (${label(a.post)})`).join(', ')}.`);
    if (last.wood_bought > 0) lastNight.push(`🔥 ${plural(last.wood_bought, 'stère acheté', 'stères achetés')} pour chauffer (${eur(last.wood_eur)}).`);
    if (last.upkeep) lastNight.push(`🧰 « ${last.upkeep.name} » entretenue (+${last.upkeep.gain} %).`);
    for (const m of last.missing) lastNight.push(`⚠️ Manque : ${m}.`);
  }
  const autoCount = domains.filter((d) => d.on).length;
  const summary = autoCount === domains.length ? 'Tout est automatique' : autoCount === 0 ? 'Vous gérez tout vous-mêmes' : `${autoCount} sur ${domains.length} en automatique`;
  return { domains, autoCount, lastNight, summary };
}
