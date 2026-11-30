-- ============================================================
-- Ruleta de premios (Cloudflare D1)
--
-- Las tablas se crean automáticamente la primera vez que se usa la
-- ruleta (/ruleta o /api/roulette/*), pero aquí queda la referencia
-- por si prefieres aplicar la migración a mano:
--
--   wrangler d1 execute persons --file=d1/migrations/0004_roulette.sql
-- ============================================================

-- Nº de giros por cuenta.
CREATE TABLE IF NOT EXISTS roulette_spins (
  username   TEXT PRIMARY KEY,
  spins      INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

-- Códigos ya usados para girar (1 código = 1 giro).
CREATE TABLE IF NOT EXISTS roulette_tickets (
  code       TEXT PRIMARY KEY,
  username   TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  ip_hash    TEXT
);

-- Premios entregados (Robux, diamantes y regalos garantizados).
CREATE TABLE IF NOT EXISTS roulette_prizes (
  id           TEXT PRIMARY KEY,
  username     TEXT NOT NULL,
  code         TEXT NOT NULL,
  label        TEXT NOT NULL,
  kind         TEXT NOT NULL,
  amount       INTEGER NOT NULL DEFAULT 0,
  spins        INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  delivered    INTEGER NOT NULL DEFAULT 0,
  delivered_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_roulette_prizes_user
  ON roulette_prizes (username, created_at);

-- Si la tabla ya existía sin las columnas de entrega, se añaden:
-- ALTER TABLE roulette_prizes ADD COLUMN delivered INTEGER NOT NULL DEFAULT 0;
-- ALTER TABLE roulette_prizes ADD COLUMN delivered_at INTEGER;

-- ------------------------------------------------------------
-- Reiniciar los giros de una cuenta (opcional):
-- ------------------------------------------------------------
-- DELETE FROM roulette_spins WHERE username = 'USUARIO';
-- DELETE FROM roulette_tickets WHERE username = 'USUARIO';
-- DELETE FROM roulette_prizes WHERE username = 'USUARIO';
