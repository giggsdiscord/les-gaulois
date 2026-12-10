-- ============================================================================
-- V8.2 — Énergie au-delà de 3 (correctif « Erreur interne du moteur »)
-- ============================================================================
-- Le schéma d'origine limitait players.action_points à 0–3. Depuis la V7.0, la maison
-- (et la corvée achetée à un autre joueur) donne de l'énergie en plus, jusqu'à 5
-- (HOUSE_ENERGY_CAP) : la base refusait alors toute l'écriture du moteur.
-- La limite est élargie à 0–10. Seule la règle change : aucune donnée n'est touchée.
-- Rejouable. À exécuter SEULE dans le SQL Editor (jamais setup_complete.sql).
-- ============================================================================
ALTER TABLE players DROP CONSTRAINT IF EXISTS players_action_points_check;
ALTER TABLE players ADD CONSTRAINT players_action_points_check CHECK (action_points BETWEEN 0 AND 10);
