/**
 * Menu des actions par type (V4.4) : chaque action métier appartient à une catégorie affichée en
 * tuile dans l'écran « Toutes mes actions ». V8.9 : 7 tuiles au lieu de 14 (anciennes adresses
 * redirigées par CATEGORY_ALIAS dans navigation.ts). Pur (aucun DOM) ; tests/app/actionHints.test.ts vérifie que toute
 * action du moteur (hors Action libre) est classée — une nouvelle action doit être ajoutée ici.
 */
import type { ActionDef } from '../engine.ts';

export interface ActionCategory {
  id: string;
  emoji: string;
  label: string;
  codes: readonly string[];
}

export const ACTION_CATEGORIES: readonly ActionCategory[] = [
  {
    id: 'vivres',
    emoji: '🌾',
    label: 'Vivres & forêt',
    codes: [
      'garden_tend', 'expand_garden', 'build_livestock_pen', 'buy_livestock', 'livestock_care', 'butcher_livestock', 'fish_hunt', 'make_preserves', 'make_cheese', 'make_ratafia',
      'cut_wood', 'forest_ban', 'lift_forest_ban',
    ],
  },
  {
    id: 'moi',
    emoji: '🏡',
    label: 'Mes affaires',
    codes: [
      'harvest_field', 'plant_crop', 'sell_produce', 'give_produce', 'expand_field', 'upgrade_field', 'build_house', 'invite_guest',
      'claim_daily_bonus', 'collect_business', 'open_business', 'upgrade_business', 'upgrade_vault', 'hire_steward', 'set_steward_reinvest', 'dismiss_steward',
      'perform_service', 'buy_service', 'rate_service', 'offer_service', 'withdraw_service',
    ],
  },
  {
    id: 'chantiers',
    emoji: '🏗️',
    label: 'Chantiers & réseaux',
    codes: [
      'face_hazard', 'plan_building', 'renovate_building', 'maintain_building', 'upgrade_building', 'clear_rubble', 'demolish_building', 'build_septic', 'track_maintenance', 'contribute_collective', 'vote_collective_project', 'eco_veto', 'lift_eco_veto',
      'survey_land', 'lay_pipes', 'repair_pipes', 'build_dam', 'connect_power', 'install_generator', 'build_power_line', 'install_meters', 'build_solar', 'connect_mining_farm', 'rd_progress', 'build_microreactor',
      'forge_tools', 'recycle_scrap', 'forge_defense', 'repair_machinery',
    ],
  },
  {
    id: 'sante',
    emoji: '🩺',
    label: 'Soins & santé',
    codes: [
      'rest', 'treat_muscular', 'preventive_strapping', 'treat_infectious', 'brew_remedies', 'analyze_water', 'withdrawal_cure', 'therapy',
    ],
  },
  {
    id: 'argent',
    emoji: '💰',
    label: 'Caisse & commerce',
    codes: [
      'collect_village_vault', 'work_public_contract', 'lease_roofs', 'vote_business_tax', 'market_sale', 'buy_supplies', 'financial_audit', 'pay_land_debt', 'transfer_sovereign_fund', 'set_carlage_fee', 'open_gite', 'close_gite', 'family_allowance', 'andorra_fiscal_scheme', 'smuggling_run', 'setup_install', 'stop_install', 'sign_order', 'market_sell_all', 'paid_service', 'buy_etf', 'sell_etf', 'set_auto_management',
      'vote_company_offer', 'vote_corp_tax', 'install_internet',
    ],
  },
  {
    id: 'village',
    emoji: '🎻',
    label: 'Vie du village',
    codes: [
      'confess', 'do_penance', 'spanish_lesson', 'banjo_evening', 'throw_tomatoes', 'sunday_mass', 'celebrate_marriage', 'hear_confession', 'mediation', 'train_apprentice', 'bor_concert', 'run_for_office', 'campaign_speech', 'vote_election',
      'assign_work_post', 'cheer_resident', 'reward_resident', 'pardon_resident', 'punish_resident', 'expel_resident', 'execute_resident', 'screen_migrant_physical', 'screen_migrant_medical', 'screen_migrant_psych',
    ],
  },
  {
    id: 'ordre',
    emoji: '🛡️',
    label: 'Diplomatie & sécurité',
    codes: [
      'recruit_troops', 'train_troops', 'develop_pole', 'upgrade_barracks', 'vote_army_order', 'launch_campaign', 'vote_campaign', 'prepare_campaign', 'defend_territory', 'set_garrison', 'vote_treaty', 'ease_tension', 'answer_visitor', 'help_neighbors', 'diplomacy_ayuntamiento', 'negotiate_spain_andorra', 'international_recognition', 'editorial',
      'forest_patrol', 'guard_rounds', 'build_watchtower', 'ruin_search', 'dismantle_lab', 'dismantle_cell', 'detain_cachot', 'border_control', 'legal_defense',
    ],
  },
];

export const FREE_ACTION_CODE = 'free_ai_action';

export function categoryOf(code: string): ActionCategory | undefined {
  return ACTION_CATEGORIES.find((c) => c.codes.includes(code));
}

/** Réglages gardés dans leur carte (Mes entreprises, Conquêtes), absents du menu (V9.0.1). */
const CARD_ONLY = new Set(['set_steward_reinvest', 'dismiss_steward', 'set_garrison']);

/**
 * Actions montrées dans le menu (V9.0.1) : un seul bouton par interrupteur (gîte, coupes de bois),
 * selon l'état du hameau. Le veto écologique se lève depuis sa propre fenêtre, en choisissant un
 * chantier suspendu. Le moteur garde les deux sens : les cartes et la carte du hameau s'en servent.
 */
export function menuActions(actions: readonly ActionDef[], state: { giteOpen: boolean; forestBanned: boolean }): ActionDef[] {
  const hidden = new Set([...CARD_ONLY, 'lift_eco_veto', state.giteOpen ? 'open_gite' : 'close_gite', state.forestBanned ? 'forest_ban' : 'lift_forest_ban']);
  return actions.filter((a) => !hidden.has(a.code));
}

export interface CategoryGroup {
  category: ActionCategory;
  actions: ActionDef[];
  /** Actions propres au métier ou aux portefeuilles du titulaire (pas « pour tous »). */
  ownCount: number;
}

/**
 * Regroupe les actions disponibles par catégorie, catégories vides retirées. Les catégories où le
 * titulaire a le plus d'actions de son métier passent en tête (ordre fixe à égalité).
 */
export function groupByCategory(actions: readonly ActionDef[]): CategoryGroup[] {
  const groups = ACTION_CATEGORIES.map((category) => {
    const list = category.codes.map((code) => actions.find((a) => a.code === code)).filter((a): a is ActionDef => a !== undefined);
    return { category, actions: list, ownCount: list.filter((a) => !a.anyone).length };
  }).filter((g) => g.actions.length > 0);
  const order = new Map(ACTION_CATEGORIES.map((c, i) => [c.id, i]));
  return groups.sort((a, b) => b.ownCount - a.ownCount || order.get(a.category.id)! - order.get(b.category.id)!);
}
