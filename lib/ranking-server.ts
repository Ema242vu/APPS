/* ============================================================
   Ranking de descargas — lógica de servidor (Cloudflare D1).

   Objetivo: que una descarga sólo cuente cuando el usuario
   REALMENTE hace clic en el enlace oficial (alpharede, mediafire,
   etc.). El punto se otorga en el servidor, en el momento exacto
   en que se redirige al enlace real, y sólo una vez por sesión.

   Reglas anti-abuso:
   1. Los pasos se validan en el servidor (no se pueden saltar).
   2. Cada sesión tiene un token de un solo uso.
   3. Una misma app sólo suma una vez cada X horas por cuenta.
   4. Límite por hora/día por cuenta y por IP.
   ============================================================ */

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { RANKING_LIMITS, RANKING_TOTAL_STEPS } from "@/lib/ranking-constants";
import type { D1DatabaseLike } from "@/lib/d1-types";
import { MAX_PROFILE_PHOTO_CHARS } from "@/lib/profile-constants";

export class RankError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "RankError";
    this.status = status;
  }
}

export type SessionStatus = "active" | "ready" | "consumed";

export type DownloadSession = {
  id: string;
  username: string | null;
  account_id: string | null;
  profile_photo: string | null;
  slug: string;
  step: number;
  status: SessionStatus;
  token: string;
  go_token: string | null;
  ip_hash: string | null;
  created_at: number;
  updated_at: number;
  expires_at: number;
  step_started_at: number;
};

/* D1 no está tipado en este proyecto: usamos una interfaz mínima
   declarada en lib/d1-types.ts. */
type Db = D1DatabaseLike;

async function getDb(): Promise<Db> {
  const { env } = await getCloudflareContext();
  const db = env.DB;
  if (!db) throw new RankError("Base de datos no disponible", 503);
  return db;
}

/* ------------------------------------------------------------
   Esquema
   La tabla se crea sola la primera vez (idempotente), así no
   hace falta ejecutar migraciones a mano en el despliegue.
   ------------------------------------------------------------ */
let schemaPromise: Promise<void> | null = null;

async function ensureSchema(db: Db): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS download_sessions (
             id TEXT PRIMARY KEY,
             username TEXT,
             account_id TEXT,
             profile_photo TEXT,
             slug TEXT NOT NULL,
             step INTEGER NOT NULL DEFAULT 1,
             status TEXT NOT NULL DEFAULT 'active',
             token TEXT NOT NULL,
             go_token TEXT,
             ip_hash TEXT,
             created_at INTEGER NOT NULL,
             updated_at INTEGER NOT NULL,
             expires_at INTEGER NOT NULL,
             step_started_at INTEGER NOT NULL
           )`
        )
        .run();
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_dl_sessions_user_slug
             ON download_sessions (username, slug)`
        )
        .run();
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_dl_sessions_status
             ON download_sessions (status, updated_at)`
        )
        .run();
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_dl_sessions_ip
             ON download_sessions (ip_hash, updated_at)`
        )
        .run();
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

/* ------------------------------------------------------------
   Utilidades
   ------------------------------------------------------------ */
function randomToken(): string {
  const uuid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${uuid}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Hash de la IP: no guardamos IPs en claro. */
export async function hashIp(ip: string | null | undefined): Promise<string | null> {
  if (!ip) return null;
  try {
    const data = new TextEncoder().encode(`persons-ranking:${ip}`);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 32);
  } catch {
    return null;
  }
}

function isValidUsername(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 40;
}

function normalizeSlug(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 80);
}

/* ------------------------------------------------------------
   Sesión de descarga
   ------------------------------------------------------------ */
export async function startOrResumeSession(input: {
  slug: string;
  username?: string | null;
  accountId?: string | null;
  profilePhoto?: string | null;
  ip?: string | null;
  resumeSessionId?: string | null;
  resumeToken?: string | null;
  skip?: boolean;
}): Promise<{ session: DownloadSession; resumed: boolean }> {
  const slug = normalizeSlug(input.slug);
  if (!slug) throw new RankError("App no válida", 400);

  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const username = isValidUsername(input.username) ? input.username.trim() : null;
  const accountId = typeof input.accountId === "string" ? input.accountId.slice(0, 64) : null;

  /* Reanudar una sesión válida del mismo usuario y app. */
  if (input.resumeSessionId && input.resumeToken) {
    const existing = (await db
      .prepare("SELECT * FROM download_sessions WHERE id = ?")
      .bind(input.resumeSessionId)
      .first()) as DownloadSession | null;

    const sameOwner =
      (existing?.account_id ?? null) === accountId &&
      (existing?.username ?? null) === username;

    if (
      existing &&
      existing.token === input.resumeToken &&
      existing.slug === slug &&
      sameOwner &&
      existing.expires_at > now &&
      existing.status !== "consumed"
    ) {
      return { session: existing, resumed: true };
    }
  }

  const ipHash = await hashIp(input.ip);

  /* Anti-bot: demasiadas sesiones abiertas desde la misma conexión. */
  if (ipHash) {
    const row = (await db
      .prepare(
        "SELECT COUNT(*) AS count FROM download_sessions WHERE ip_hash = ? AND created_at > ?"
      )
      .bind(ipHash, now - 60 * 60 * 1000)
      .first()) as { count?: number } | null;
    if ((row?.count ?? 0) >= RANKING_LIMITS.maxSessionsPerIpPerHour) {
      throw new RankError(
        "Demasiadas descargas desde esta conexión. Espera un rato e inténtalo de nuevo.",
        429
      );
    }
  }

  const id = randomToken();
  const token = randomToken();
  /* La descarga es directa: no hay pasos de verificación. La sesión
     nace "lista" y con su token de clic, así el punto del ranking se
     concede cuando el usuario pulsa el enlace oficial. */
  const step = RANKING_TOTAL_STEPS;
  const status: SessionStatus = "ready";
  const goToken = randomToken();
  const expiresAt = now + RANKING_LIMITS.sessionTtlMs;
  const storedPhoto =
    typeof input.profilePhoto === "string" &&
    input.profilePhoto.length > 0 &&
    input.profilePhoto.length <= MAX_PROFILE_PHOTO_CHARS
      ? input.profilePhoto
      : null;

  await db
    .prepare(
      `INSERT INTO download_sessions
        (id, username, account_id, profile_photo, slug, step, status, token, go_token,
         ip_hash, created_at, updated_at, expires_at, step_started_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      username,
      accountId,
      storedPhoto,
      slug,
      step,
      status,
      token,
      goToken,
      ipHash,
      now,
      now,
      expiresAt,
      now
    )
    .run();

  const session: DownloadSession = {
    id,
    username,
    account_id: accountId,
    profile_photo: storedPhoto,
    slug,
    step,
    status,
    token,
    go_token: goToken,
    ip_hash: ipHash,
    created_at: now,
    updated_at: now,
    expires_at: expiresAt,
    step_started_at: now,
  };

  return { session, resumed: false };
}

export async function getSession(sessionId: string): Promise<DownloadSession | null> {
  const db = await getDb();
  await ensureSchema(db);
  const row = (await db
    .prepare("SELECT * FROM download_sessions WHERE id = ?")
    .bind(sessionId)
    .first()) as DownloadSession | null;
  return row ?? null;
}

/** Avanza un paso. El servidor manda: no se pueden saltarse pasos. */
export async function advanceSession(input: {
  sessionId: string;
  token: string;
  nextStep: number;
}): Promise<DownloadSession> {
  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const session = (await db
    .prepare("SELECT * FROM download_sessions WHERE id = ?")
    .bind(input.sessionId)
    .first()) as DownloadSession | null;

  if (!session) throw new RankError("Verificación no encontrada. Empieza de nuevo.", 404);
  if (session.token !== input.token) throw new RankError("Verificación inválida.", 403);
  if (session.expires_at <= now)
    throw new RankError("La verificación expiró. Empieza de nuevo.", 410);
  if (session.status !== "active")
    throw new RankError("Esta verificación ya se completó.", 409);
  if (input.nextStep !== session.step + 1)
    throw new RankError("Los pasos deben completarse en orden.", 400);
  if (now - session.step_started_at < RANKING_LIMITS.minStepMs)
    throw new RankError("Demasiado rápido. Espera un momento.", 429);

  await db
    .prepare(
      "UPDATE download_sessions SET step = ?, updated_at = ?, step_started_at = ? WHERE id = ?"
    )
    .bind(input.nextStep, now, now, input.sessionId)
    .run();

  return { ...session, step: input.nextStep, updated_at: now, step_started_at: now };
}

/** Marca la sesión como lista y genera el token de un solo uso del clic final. */
export async function finalizeSession(input: {
  sessionId: string;
  token: string;
}): Promise<{ session: DownloadSession; goToken: string }> {
  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const session = (await db
    .prepare("SELECT * FROM download_sessions WHERE id = ?")
    .bind(input.sessionId)
    .first()) as DownloadSession | null;

  if (!session) throw new RankError("Verificación no encontrada. Empieza de nuevo.", 404);
  if (session.token !== input.token) throw new RankError("Verificación inválida.", 403);
  if (session.expires_at <= now)
    throw new RankError("La verificación expiró. Empieza de nuevo.", 410);
  if (session.status === "consumed")
    throw new RankError("Esta descarga ya fue procesada.", 409);
  if (session.step < RANKING_TOTAL_STEPS)
    throw new RankError("Todavía faltan pasos de verificación.", 403);

  const goToken = session.go_token || randomToken();

  await db
    .prepare(
      "UPDATE download_sessions SET status = 'ready', go_token = ?, updated_at = ? WHERE id = ?"
    )
    .bind(goToken, now, session.id)
    .run();

  return { session: { ...session, status: "ready", go_token: goToken, updated_at: now }, goToken };
}

/* ------------------------------------------------------------
   Límites por cuenta / IP antes de sumar el punto
   ------------------------------------------------------------ */
async function canCount(
  db: Db,
  session: DownloadSession,
  now: number
): Promise<{ ok: boolean; reason?: string }> {
  if (!session.username) return { ok: false, reason: "sin_cuenta" };

  /* 1) Una misma app sólo cuenta una vez cada X horas. */
  const cooldown = (await db
    .prepare(
      `SELECT updated_at FROM download_sessions
       WHERE username = ? AND slug = ? AND status = 'consumed' AND updated_at > ?
       ORDER BY updated_at DESC LIMIT 1`
    )
    .bind(session.username, session.slug, now - RANKING_LIMITS.cooldownPerAppMs)
    .first()) as { updated_at?: number } | null;
  if (cooldown) return { ok: false, reason: "cooldown" };

  /* 2) Límite por hora y por día de la cuenta. */
  const perHour = (await db
    .prepare(
      `SELECT COUNT(*) AS count FROM download_sessions
       WHERE username = ? AND status = 'consumed' AND updated_at > ?`
    )
    .bind(session.username, now - 60 * 60 * 1000)
    .first()) as { count?: number } | null;
  if ((perHour?.count ?? 0) >= RANKING_LIMITS.maxPerHour)
    return { ok: false, reason: "limite_hora" };

  const perDay = (await db
    .prepare(
      `SELECT COUNT(*) AS count FROM download_sessions
       WHERE username = ? AND status = 'consumed' AND updated_at > ?`
    )
    .bind(session.username, now - 24 * 60 * 60 * 1000)
    .first()) as { count?: number } | null;
  if ((perDay?.count ?? 0) >= RANKING_LIMITS.maxPerDay)
    return { ok: false, reason: "limite_dia" };

  /* 3) Límite por IP (varias cuentas desde el mismo conexión). */
  if (session.ip_hash) {
    const perIp = (await db
      .prepare(
        `SELECT COUNT(*) AS count FROM download_sessions
         WHERE ip_hash = ? AND status = 'consumed' AND updated_at > ?`
      )
      .bind(session.ip_hash, now - 24 * 60 * 60 * 1000)
      .first()) as { count?: number } | null;
    if ((perIp?.count ?? 0) >= RANKING_LIMITS.maxCountedPerIpPerDay)
      return { ok: false, reason: "limite_ip" };
  }

  return { ok: true };
}

/**
 * Consume la sesión (clic final).
 * Devuelve el slug para poder redirigir al enlace real.
 *
 * Las descargas de apps ya NO suman puntos al ranking: sólo cuentan
 * los códigos de alpha (el link del ranking) y los giros de la ruleta.
 */
export async function consumeSession(input: {
  sessionId: string;
  goToken: string;
}): Promise<{ session: DownloadSession; counted: boolean; reason?: string }> {
  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const session = (await db
    .prepare("SELECT * FROM download_sessions WHERE id = ?")
    .bind(input.sessionId)
    .first()) as DownloadSession | null;

  if (!session) throw new RankError("Descarga no encontrada.", 404);
  if (!session.go_token || session.go_token !== input.goToken)
    throw new RankError("Enlace de descarga inválido.", 403);
  if (session.expires_at <= now)
    throw new RankError("El enlace expiró. Vuelve a generar la descarga.", 410);

  /* Ya se usó: se deja pasar al enlace, pero sin sumar otra vez. */
  if (session.status === "consumed") {
    return { session, counted: false, reason: "ya_contada" };
  }

  const check = await canCount(db, session, now);
  let counted = false;
  let reason: string | undefined = check.reason;

  /* IMPORTANTE: las descargas de apps NO suman puntos al ranking.
     Sólo cuentan los códigos de alpha (el link del ranking) y la
     ruleta. Aquí sólo se guarda la foto si la cuenta todavía no
     tenía una: la foto pública se actualiza desde /api/profile/photo
     y una descarga antigua no debe pisarla. */
  if (check.ok && session.username) {
    await db
      .prepare(
        `INSERT INTO accounts (username, profile_photo, downloads, updated_at)
         VALUES (?, ?, 0, datetime('now'))
         ON CONFLICT(username) DO UPDATE SET
           profile_photo = COALESCE(accounts.profile_photo, excluded.profile_photo),
           updated_at = datetime('now')`
      )
      .bind(session.username, session.profile_photo ?? null)
      .run();
    counted = false;
    reason = "sin_puntos";
  }

  await db
    .prepare("UPDATE download_sessions SET status = 'consumed', updated_at = ? WHERE id = ?")
    .bind(now, session.id)
    .run();

  return { session: { ...session, status: "consumed", updated_at: now }, counted, reason };
}

/** Descargas verificadas de un usuario concreto. */
export async function getVerifiedDownloads(username: string): Promise<number> {
  const db = await getDb();
  await ensureSchema(db);
  const row = (await db
    .prepare("SELECT downloads FROM accounts WHERE username = ?")
    .bind(username)
    .first()) as { downloads?: number } | null;
  return row?.downloads ?? 0;
}
