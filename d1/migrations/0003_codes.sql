-- ============================================================
-- Códigos de alpha + puntos extra para el ranking (Cloudflare D1)
--
-- La tabla se crea automáticamente la primera vez que se usa la
-- API (/api/codes), pero aquí queda la referencia por si
-- prefieres aplicar la migración a mano:
--
--   wrangler d1 execute persons --file=d1/migrations/0003_codes.sql
-- ============================================================

-- Códigos generados en /codigos (1 por visita desde alpha).
CREATE TABLE IF NOT EXISTS user_codes (
  code         TEXT PRIMARY KEY,
  username     TEXT NOT NULL,
  account_id   TEXT,
  points       INTEGER NOT NULL DEFAULT 2,
  reward       INTEGER NOT NULL DEFAULT 2,
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  claimed      INTEGER NOT NULL DEFAULT 0,
  claimed_at   INTEGER,
  ip_hash      TEXT,
  purpose      TEXT NOT NULL DEFAULT 'codigos'
);

-- Puntos extra del ranking (2 por código normal; 3 o 4 si es especial).
CREATE TABLE IF NOT EXISTS ranking_points (
  username   TEXT PRIMARY KEY,
  points     INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

-- Pases de alpha: 1 código por pase, un solo uso y con IP.
CREATE TABLE IF NOT EXISTS alpha_passes (
  token      TEXT PRIMARY KEY,
  ip_hash    TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used       INTEGER NOT NULL DEFAULT 0,
  campaign   TEXT NOT NULL DEFAULT 'normal'
);

-- Si la base ya existía antes del método especial, añade las columnas
-- a mano (si ya existen, SQLite dará error: se puede ignorar):
-- ALTER TABLE user_codes ADD COLUMN reward INTEGER NOT NULL DEFAULT 2;
-- ALTER TABLE alpha_passes ADD COLUMN campaign TEXT NOT NULL DEFAULT 'normal';

CREATE INDEX IF NOT EXISTS idx_user_codes_user
  ON user_codes (username, created_at);

CREATE INDEX IF NOT EXISTS idx_user_codes_ip
  ON user_codes (ip_hash, created_at);

-- ------------------------------------------------------------
-- Reiniciar los puntos extra del ranking (opcional):
-- ------------------------------------------------------------
-- DELETE FROM ranking_points;
-- UPDATE accounts SET downloads = 0;
