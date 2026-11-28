-- ============================================================
-- Ranking de descargas verificadas (Cloudflare D1)
--
-- La tabla se crea automáticamente la primera vez que se usa la
-- API (/api/download), pero aquí queda la referencia por si
-- prefieres applying la migración a mano:
--
--   wrangler d1 execute persons --file=d1/migrations/0002_ranking_sessions.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS download_sessions (
  id            TEXT PRIMARY KEY,
  username      TEXT,
  account_id    TEXT,
  profile_photo TEXT,
  slug          TEXT NOT NULL,
  step          INTEGER NOT NULL DEFAULT 1,
  status        TEXT NOT NULL DEFAULT 'active', -- active | ready | consumed
  token         TEXT NOT NULL,
  go_token      TEXT,
  ip_hash       TEXT,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  expires_at    INTEGER NOT NULL,
  step_started_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_dl_sessions_user_slug
  ON download_sessions (username, slug);

CREATE INDEX IF NOT EXISTS idx_dl_sessions_status
  ON download_sessions (status, updated_at);

CREATE INDEX IF NOT EXISTS idx_dl_sessions_ip
  ON download_sessions (ip_hash, updated_at);

-- ------------------------------------------------------------
-- Reiniciar el ranking (opcional, descomentar y ejecutar):
-- ------------------------------------------------------------
-- UPDATE accounts SET downloads = 0;
-- DELETE FROM download_sessions;
