-- ============================================================
-- Perfiles públicos (Cloudflare D1)
--
-- La tabla `accounts` también se crea automáticamente desde
-- /api/profile/photo. Esta migración es la referencia para
-- crearla a mano en una base nueva:
--
--   wrangler d1 execute persons --file=d1/migrations/0005_public_profiles.sql
--
-- En bases que ya tienen `accounts`, no borra ni modifica nada.
-- ============================================================

CREATE TABLE IF NOT EXISTS accounts (
  username      TEXT PRIMARY KEY,
  profile_photo TEXT,
  downloads     INTEGER NOT NULL DEFAULT 0,
  updated_at    TEXT
);
