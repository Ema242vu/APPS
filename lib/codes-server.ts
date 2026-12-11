/* ============================================================
   Códigos aleatorios + puntos extra para el ranking.

   Flujo:
   1. El usuario entra a /codigos (normalmente desde un link de
      alpha, que ya le mostró los anuncios).
   2. La página pide un código al servidor: 1 código por visita.
   3. El servidor guarda el código; los puntos se suman cuando el
      usuario lo canjea a mano en el ranking.
   4. Hay dos métodos:
      - normal: 2 puntos.
      - especial: 3 puntos, con un 40% de probabilidad de 4.

   Anti-abuso:
   - Límite por cuenta (hora/día) y por IP (hora).
   - El código es de un solo uso y caduca.
   - Los puntos se acumulan en la tabla ranking_points y el
     ranking los suma a las descargas verificadas.
   ============================================================ */

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1DatabaseLike } from "@/lib/d1-types";
import { hashIp } from "@/lib/ranking-server";
import { MAX_PROFILE_PHOTO_CHARS } from "@/lib/profile-constants";
import {
  checkRankingPointsWindow,
  formatRankingPointsWait,
  isRankingPointsClosed,
  RANKING_POINTS_PER_WINDOW,
  RANKING_POINTS_WINDOW_MS,
  type RankingPointWindowEvent,
  type RankingPointWindowResult,
} from "@/lib/points-limit";

type Db = D1DatabaseLike;

/** Puntos que otorga un código del método normal. */
export const CODE_POINTS = 2;

/** Puntos del método especial (3, o 4 con un 40% de probabilidad). */
export const BONUS_POINTS = 3;
export const BONUS_MAX_POINTS = 4;
/** Probabilidad (%) de que un código especial valga 4 puntos. */
export const BONUS_JACKPOT_CHANCE = 40;

/** Campaña del pase de alpha: normal (2 pts) o especial (3-4 pts). */
export type AlphaPassCampaign = "normal" | "bonus";

/** Puntos que vale un código según el método que lo generó. */
export function rollCodeReward(campaign: AlphaPassCampaign): number {
  if (campaign !== "bonus") return CODE_POINTS;
  return Math.random() * 100 < BONUS_JACKPOT_CHANCE
    ? BONUS_MAX_POINTS
    : BONUS_POINTS;
}

/** Validez del código para poder canjearlo. */
export const CODE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Límites anti-abuso: **desactivados** (códigos infinitos).
 *
 * El único control que queda es el tiempo real de anuncios en alpha
 * (ALPHA_MIN_DWELL_MS, que además se acumula): sin ver los anuncios no
 * hay código, pero no hay tope de cuántos códigos puedes tener.
 */
export const CODE_LIMITS = {
  maxPerAccountPerHour: Number.POSITIVE_INFINITY,
  maxPerAccountPerDay: Number.POSITIVE_INFINITY,
  maxPerIpPerHour: Number.POSITIVE_INFINITY,
};

export class CodeError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "CodeError";
    this.status = status;
  }
}

export type GeneratedCode = {
  code: string;
  username: string;
  points: number;
  expiresAt: number;
};

export type RedeemResult = {
  ok: boolean;
  msg: string;
  code?: string;
};

/** Origen de los puntos del ranking. */
export type RankingPointSource = "codigo" | "mision";

let schemaPromise: Promise<void> | null = null;
let rankingResetChecked = false;

async function getDb(): Promise<Db> {
  const { env } = await getCloudflareContext();
  const db = env.DB;
  if (!db) throw new CodeError("Base de datos no disponible", 503);
  return db;
}

/**
 * Ejecuta una sentencia de la base de datos sin romper el flujo si
 * falla (por ejemplo, si una columna ya existe o si D1 rechaza un
 * ALTER). Los errores se anotan en los logs, pero la web sigue
 * funcionando.
 */
async function safeRun(db: Db, sql: string, label: string): Promise<void> {
  try {
    await db.prepare(sql).run();
  } catch (error) {
    try {
      console.error(`[codes-schema] ${label}: ${String(error)}`);
    } catch {}
  }
}

/**
 * Todo el esquema de códigos/puntos en una lista.
 *
 * IMPORTANTE: se ejecuta con un solo `db.batch` (un único viaje a
 * D1). Antes eran 10-11 consultas seguidas en cada arranque en frío
 * del Worker y, en el plan gratuito de Cloudflare, eso agotaba el
 * tiempo de CPU y devolvía el error 1102. El batch hace exactamente
 * lo mismo en una sola operación.
 */
const CODE_SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS user_codes (
     code TEXT PRIMARY KEY,
     username TEXT NOT NULL,
     account_id TEXT,
     points INTEGER NOT NULL DEFAULT 2,
     reward INTEGER NOT NULL DEFAULT 2,
     created_at INTEGER NOT NULL,
     expires_at INTEGER NOT NULL,
     claimed INTEGER NOT NULL DEFAULT 0,
     claimed_at INTEGER,
     ip_hash TEXT,
     purpose TEXT NOT NULL DEFAULT 'codigos'
   )`,
  `CREATE TABLE IF NOT EXISTS ranking_points (
     username TEXT PRIMARY KEY,
     points INTEGER NOT NULL DEFAULT 0,
     updated_at INTEGER NOT NULL
   )`,
  /* Historial PÚBLICO de puntos reclamados: quién, cuántos, de
     dónde vienen (código de alpha) y la hora exacta. */
  `CREATE TABLE IF NOT EXISTS ranking_point_events (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     username TEXT NOT NULL,
     points INTEGER NOT NULL,
     source TEXT NOT NULL DEFAULT 'codigo',
     created_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_ranking_point_events_created
     ON ranking_point_events (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_ranking_point_events_user
     ON ranking_point_events (username, created_at DESC)`,
  /* Ajustes internos (por ejemplo, el reinicio único del ranking). */
  `CREATE TABLE IF NOT EXISTS app_settings (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   )`,
  /* Pases de alpha: 1 código por cada visita que viene de alpha. */
  `CREATE TABLE IF NOT EXISTS alpha_passes (
     token TEXT PRIMARY KEY,
     ip_hash TEXT,
     created_at INTEGER NOT NULL,
     expires_at INTEGER NOT NULL,
     used INTEGER NOT NULL DEFAULT 0,
     campaign TEXT NOT NULL DEFAULT 'normal',
     from_page TEXT
   )`,
  /* Tiempo acumulado de anuncios (por IP y por tipo de código).
     Sirve para que el tiempo se vaya sumando entre visitas: si los
     anuncios salen rápido, el usuario ve los que pueda y no se
     queda bloqueado para siempre. */
  `CREATE TABLE IF NOT EXISTS alpha_wait (
     ip_hash TEXT NOT NULL,
     kind TEXT NOT NULL DEFAULT 'codigos',
     waited_ms INTEGER NOT NULL DEFAULT 0,
     updated_at INTEGER NOT NULL,
     PRIMARY KEY (ip_hash, kind)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_user_codes_user
     ON user_codes (username, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_user_codes_ip
     ON user_codes (ip_hash, created_at)`,
];

async function ensureSchema(db: Db): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      let batchDone = false;

      /* Camino rápido: todas las tablas e índices en un solo batch. */
      if (typeof db.batch === "function") {
        try {
          await db.batch(CODE_SCHEMA_SQL.map((sql) => db.prepare(sql)));
          batchDone = true;
        } catch (error) {
          try {
            console.error(`[codes-schema] batch: ${String(error)}`);
          } catch {}
        }
      }

      /* Respaldo para entornos sin `batch` (o si el batch falla). */
      if (!batchDone) {
        for (const sql of CODE_SCHEMA_SQL) {
          await safeRun(db, sql, "codes-schema");
        }
      }

      /* Si la tabla ya existía sin las columnas nuevas, se añaden.
         Son dos PRAGMA (uno por tabla) en el peor caso. */
      try {
        await ensureColumns(db, "user_codes", [
          { name: "purpose", type: "TEXT NOT NULL DEFAULT 'codigos'" },
          { name: "reward", type: "INTEGER NOT NULL DEFAULT 2" },
        ]);
      } catch (error) {
        try {
          console.error(`[codes-schema] user_codes: ${String(error)}`);
        } catch {}
      }

      /* Campaña del pase: normal (2 pts) o especial (3-4 pts). */
      try {
        await ensureColumns(db, "alpha_passes", [
          { name: "campaign", type: "TEXT NOT NULL DEFAULT 'normal'" },
          { name: "from_page", type: "TEXT" },
        ]);
      } catch (error) {
        try {
          console.error(`[codes-schema] alpha_passes: ${String(error)}`);
        } catch {}
      }
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

/**
 * Reinicio único del ranking (2026-12-06): deja a todo el mundo con
 * cero puntos para empezar la nueva temporada de misiones.
 *
 * La marca en `app_settings` evita que se borren los puntos nuevos en
 * cada arranque en frío del Worker. Si el borrado falla, la marca se
 * retira para que el siguiente request lo vuelva a intentar.
 */
const RANKING_RESET_KEY = "ranking_zero_reset_2026_12_06";

async function ensureRankingResetOnce(db: Db): Promise<void> {
  if (rankingResetChecked) return;
  await resetRankingOnce(db);
  rankingResetChecked = true;
}

async function resetRankingOnce(db: Db): Promise<void> {
  const now = Date.now();
  const notDone = `NOT EXISTS (
    SELECT 1 FROM app_settings WHERE key = ?
  )`;

  /* El batch de D1 es transaccional y serializa las escrituras.
     Si dos Workers intentan el reinicio a la vez, el primero borra
     e inserta la marca; el segundo ya ve la marca y sus DELETE no
     tocan nada. Así ningún punto nuevo se borra por accidente. */
  if (typeof db.batch === "function") {
    await db.batch([
      db.prepare(`DELETE FROM ranking_points WHERE ${notDone}`).bind(
        RANKING_RESET_KEY
      ),
      db.prepare(`DELETE FROM ranking_point_events WHERE ${notDone}`).bind(
        RANKING_RESET_KEY
      ),
      /* También se limpian los códigos ya cobrados para que la
         ventana móvil de 20 puntos/3 h empiece desde cero. Los
         códigos sin cobrar se conservan. */
      db
        .prepare(`DELETE FROM user_codes WHERE points > 0 AND ${notDone}`)
        .bind(RANKING_RESET_KEY),
      db
        .prepare(
          `INSERT OR IGNORE INTO app_settings (key, value, updated_at)
           VALUES (?, 'done', ?)`
        )
        .bind(RANKING_RESET_KEY, now),
    ]);
    return;
  }

  /* Respaldo para entornos sin batch. */
  const existing = (await db
    .prepare("SELECT value FROM app_settings WHERE key = ? LIMIT 1")
    .bind(RANKING_RESET_KEY)
    .first<{ value?: string }>()) as { value?: string } | null;
  if (existing) return;

  await db.prepare("DELETE FROM ranking_points").run();
  await db.prepare("DELETE FROM ranking_point_events").run();
  await db.prepare("DELETE FROM user_codes WHERE points > 0").run();
  await db
    .prepare(
      `INSERT OR IGNORE INTO app_settings (key, value, updated_at)
       VALUES (?, 'done', ?)`
    )
    .bind(RANKING_RESET_KEY, now)
    .run();
}

/** Añade columnas que falten en una tabla (idempotente). */
async function ensureColumns(
  db: Db,
  table: string,
  columns: { name: string; type: string }[]
): Promise<void> {
  const info = (await db
    .prepare(`PRAGMA table_info(${table})`)
    .all()) as { results?: { name?: string }[] };

  const existing = new Set(
    (info?.results ?? []).map((row) => String(row.name ?? "").toLowerCase())
  );

  for (const col of columns) {
    if (existing.has(col.name.toLowerCase())) continue;
    await db
      .prepare(`ALTER TABLE ${table} ADD COLUMN ${col.name} ${col.type}`)
      .run();
  }
}

/* Alfabeto sin caracteres ambiguos (0/O, 1/I/L). */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(): string {
  let out = "";
  for (let i = 0; i < 8; i += 1) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `PERS-${out}`;
}

function normalizeUsername(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 40);
}

function normalizeCode(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().toUpperCase().slice(0, 32);
}

/**
 * Para qué sirve un código:
 *   "codigos" → el de /codigos: da puntos al ranking (al escribirlo
 *               a mano) y 30 minutos de acceso directo extra.
 *   "ruleta"  → el de la ruleta: da 1 giro (no da puntos).
 *
 * Son independientes: un código de puntos NO sirve para girar y un
 * código de ruleta NO se canjea por puntos en el ranking.
 */
export type CodePurpose = "codigos" | "ruleta";

/**
 * Genera un código para la cuenta indicada. **No suma puntos aquí**:
 * los puntos se suman cuando el usuario canjea el código a mano en
 * /ranking. El premio del código queda guardado en `reward`.
 * Solo 1 código por visita (la página lo pide una sola vez al cargar).
 *
 * options.reward: puntos que valdrá el código al canjearlo
 *                 (2 normal, 3 o 4 especial).
 * options.purpose: para qué sirve el código (puntos o ruleta).
 */
export async function generateCode(
  input: {
    username: string;
    accountId?: string | null;
    profilePhoto?: string | null;
    ip?: string | null;
  },
  options?: { reward?: number; purpose?: CodePurpose }
): Promise<GeneratedCode> {
  const username = normalizeUsername(input.username);
  if (!username) throw new CodeError("Necesitas una cuenta para generar códigos.", 400);

  const purpose: CodePurpose = options?.purpose === "ruleta" ? "ruleta" : "codigos";

  /* Los códigos de la ruleta no valen puntos. Los del ranking guardan
     el premio (2, 3 o 4) en `reward`; `points` queda en 0 hasta que el
     usuario los canjea a mano en /ranking. */
  const reward =
    purpose === "ruleta"
      ? 0
      : Math.max(1, Math.round(options?.reward ?? CODE_POINTS));

  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const ipHash = await hashIp(input.ip);

  /* SIN LÍMITES de códigos: se pueden generar todos los que quieras.
     El único control es el tiempo real de anuncios en alpha
     (ALPHA_MIN_DWELL_MS, acumulado). */

  /* Código único. */
  let code = randomCode();
  for (let i = 0; i < 6; i += 1) {
    const exists = await db
      .prepare("SELECT code FROM user_codes WHERE code = ?")
      .bind(code)
      .first();
    if (!exists) break;
    code = randomCode();
  }

  const expiresAt = now + CODE_TTL_MS;

  await db
    .prepare(
      `INSERT INTO user_codes
        (code, username, account_id, points, reward, created_at, expires_at, claimed, ip_hash, purpose)
       VALUES (?, ?, ?, 0, ?, ?, ?, 0, ?, ?)`
    )
    .bind(
      code,
      username,
      typeof input.accountId === "string" ? input.accountId.slice(0, 64) : null,
      reward,
      now,
      expiresAt,
      ipHash,
      purpose
    )
    .run();

  return { code, username, points: reward, expiresAt };
}

/**
 * Suma puntos al ranking de una cuenta.
 * Se usa al generar un código con puntos y al canjearlo a mano.
 * La ruleta NO suma puntos de ranking.
 *
 * Cada llamada queda registrada en `ranking_point_events` (historial
 * público con la hora y el origen de los puntos).
 */
export async function addRankingPoints(
  username: string,
  points: number,
  profilePhoto?: string | null,
  db?: Db,
  now?: number,
  source: RankingPointSource = "codigo"
): Promise<void> {
  if (!username || points <= 0) return;

  const database = db ?? (await getDb());
  await ensureSchema(database);
  await ensureRankingResetOnce(database);
  const stamp = now ?? Date.now();
  const storedPhoto =
    typeof profilePhoto === "string" &&
    profilePhoto.length > 0 &&
    profilePhoto.length <= MAX_PROFILE_PHOTO_CHARS
      ? profilePhoto
      : null;

  /* Que la cuenta exista en el ranking aunque no haya descargado nada. */
  await database
    .prepare(
      `INSERT INTO accounts (username, profile_photo, downloads, updated_at)
       VALUES (?, ?, 0, datetime('now'))
       ON CONFLICT(username) DO NOTHING`
    )
    .bind(username, storedPhoto)
    .run();

  /* Puntos extra para el ranking. */
  await database
    .prepare(
      `INSERT INTO ranking_points (username, points, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(username) DO UPDATE SET
         points = points + excluded.points,
         updated_at = excluded.updated_at`
    )
    .bind(username, points, stamp)
    .run();

  /* Historial público de puntos: hora exacta + origen.
     Si falla el registro, los puntos ya están sumados igualmente. */
  try {
    await database
      .prepare(
        `INSERT INTO ranking_point_events (username, points, source, created_at)
         VALUES (?, ?, ?, ?)`
      )
      .bind(username, points, source, stamp)
      .run();
  } catch (error) {
    try {
      console.error(`[ranking-point-event] ${String(error)}`);
    } catch {}
  }
}

/* Puntos canjeados dentro de la ventana actual. Los canjes nuevos
   guardan `claimed_at`; para los antiguos se usa la fecha del código
   como aproximación, así el límite también frena los canjes recientes
   anteriores a esta regla. */
async function getRecentClaimedPoints(
  db: Db,
  username: string,
  now: number
): Promise<RankingPointWindowEvent[]> {
  const rows = await db
    .prepare(
      `SELECT points, COALESCE(claimed_at, created_at) AS created_at
       FROM user_codes
       WHERE username = ?
         AND points > 0
         AND COALESCE(claimed_at, created_at) > ?
       ORDER BY COALESCE(claimed_at, created_at) ASC`
    )
    .bind(username, now - RANKING_POINTS_WINDOW_MS)
    .all<{ points?: number; created_at?: number }>();

  return (rows.results ?? []).map((row) => ({
    points: Number(row.points ?? 0),
    createdAt: Number(row.created_at ?? 0),
  }));
}

function pointsLimitError(
  limit: RankingPointWindowResult,
  reward: number,
  now: number
): { ok: false; msg: string } {
  const wait = formatRankingPointsWait(
    Math.max(0, (limit.retryAt ?? now + RANKING_POINTS_WINDOW_MS) - now)
  );
  const remaining =
    limit.remaining > 0
      ? ` Te ${limit.remaining === 1 ? "queda" : "quedan"} ${limit.remaining} punto${
          limit.remaining === 1 ? "" : "s"
        } y este código vale ${reward}.`
      : "";

  return {
    ok: false,
    msg: `Límite de ${RANKING_POINTS_PER_WINDOW} puntos cada 3 horas.${remaining} Inténtalo de nuevo en ${wait}. El código no se ha gastado.`,
  };
}

/**
 * Canjea un código escrito a mano y suma sus puntos al ranking.
 *
 * Cada código se puede cobrar una sola vez: la columna `points` del
 * código pasa de 0 a su premio (2, 3 o 4) cuando se cobra (con un
 * UPDATE condicional, así que dos navegadores a la vez no pueden
 * cobrarlo dos veces).
 *
 * Límite: 20 puntos por cuenta en una ventana móvil de 3 horas. Si
 * el premio no cabe, el código sigue sin usarse.
 */
export async function claimCodePoints(input: {
  code: string;
  username: string;
  profilePhoto?: string | null;
  source?: RankingPointSource;
}): Promise<{ ok: boolean; msg: string; points?: number }> {
  const code = normalizeCode(input.code);
  const username = normalizeUsername(input.username);

  if (!code) return { ok: false, msg: "Escribe un código." };
  if (!username) return { ok: false, msg: "Inicia sesión para canjear tu código." };
  if (isRankingPointsClosed()) {
    return {
      ok: false,
      msg: "La recepción de puntos ha terminado. El ranking está cerrado; el código no se ha gastado.",
    };
  }

  const db = await getDb();
  await ensureSchema(db);
  /* Si este es el primer canje tras el reinicio del ranking, se
     limpian los puntos viejos ANTES de sumar los nuevos. */
  await ensureRankingResetOnce(db);

  const now = Date.now();
  const row = (await db
    .prepare("SELECT * FROM user_codes WHERE code = ?")
    .bind(code)
    .first()) as
    | {
        code: string;
        username: string;
        points: number;
        reward?: number | null;
        expires_at: number;
        account_id: string | null;
        purpose?: string | null;
      }
    | null;

  if (!row) return { ok: false, msg: "Ese código no existe." };
  if (row.username !== username)
    return { ok: false, msg: "Ese código no pertenece a tu cuenta." };
  if (row.expires_at <= now) return { ok: false, msg: "Ese código ya caducó." };
  if (Number(row.points ?? 0) > 0)
    return { ok: false, msg: "Ese código ya se canjeó." };

  /* Los códigos de la ruleta no dan puntos: no se canjean aquí. */
  if (row.purpose === "ruleta")
    return {
      ok: false,
      msg: "Ese código es de la ruleta: no da puntos de ranking.",
    };

  /* Si el código ya se usó en un giro de la ruleta, no se puede
     volver a cobrar. */
  try {
    const spin = await db
      .prepare("SELECT code FROM roulette_tickets WHERE code = ?")
      .bind(code)
      .first();
    if (spin) return { ok: false, msg: "Ese código ya se usó en un giro." };
  } catch {
    /* Si la tabla de la ruleta no existe todavía, se ignora. */
  }

  /* Premio guardado al generar el código (2 normal, 3 o 4 especial).
     Los códigos antiguos no tienen `reward`: valen 2. */
  const reward = Math.max(1, Math.round(Number(row.reward ?? CODE_POINTS)));

  /* Tope de 20 puntos en 3 horas. Primero se comprueba para devolver
     un mensaje útil; el UPDATE lo vuelve a comprobar de forma
     atómica para que dos canjes simultáneos no superen el límite. */
  const recent = await getRecentClaimedPoints(db, username, now);
  const limit = checkRankingPointsWindow(recent, reward, now);
  if (!limit.allowed) return pointsLimitError(limit, reward, now);

  /* Cobro único y límite atómico: sólo se marca el código si su
     premio cabe en la ventana. `claimed_at` alimenta el cómputo de
     los siguientes canjes en cuanto termina esta operación. */
  const result = (await db
    .prepare(
      `UPDATE user_codes
       SET points = ?, claimed_at = ?
       WHERE code = ? AND username = ? AND points = 0
         AND (
           SELECT COALESCE(SUM(points), 0)
           FROM user_codes
           WHERE username = ?
             AND points > 0
             AND COALESCE(claimed_at, created_at) > ?
         ) + ? <= ${RANKING_POINTS_PER_WINDOW}`
    )
    .bind(
      reward,
      now,
      code,
      username,
      username,
      now - RANKING_POINTS_WINDOW_MS,
      reward
    )
    .run()) as { meta?: { changes?: number } } | null;

  if ((result?.meta?.changes ?? 0) === 0) {
    /* Pudo ganar la carrera otro canje y agotar el tope justo ahora. */
    const latest = checkRankingPointsWindow(
      await getRecentClaimedPoints(db, username, now),
      reward,
      now
    );
    if (!latest.allowed) return pointsLimitError(latest, reward, now);
    return { ok: false, msg: "Ese código ya se canjeó." };
  }

  await addRankingPoints(
    username,
    reward,
    input.profilePhoto ?? null,
    db,
    now,
    input.source ?? "codigo"
  );

  return {
    ok: true,
    msg: `¡Código canjeado! +${reward} puntos para tu ranking.`,
    points: reward,
  };
}

/** Canjea un código: sólo una vez y sólo por la cuenta que lo generó. */
export async function redeemCode(input: {
  code: string;
  username: string;
}): Promise<RedeemResult> {
  const code = normalizeCode(input.code);
  const username = normalizeUsername(input.username);
  if (!code) return { ok: false, msg: "Escribe un código." };
  if (!username) return { ok: false, msg: "Inicia sesión para canjear códigos." };

  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const row = (await db
    .prepare("SELECT * FROM user_codes WHERE code = ?")
    .bind(code)
    .first()) as
    | {
        code: string;
        username: string;
        points: number;
        expires_at: number;
        claimed: number;
      }
    | null;

  if (!row) return { ok: false, msg: "Código inválido." };
  if (row.claimed) return { ok: false, msg: "Ese código ya fue canjeado." };
  if (row.expires_at <= now) return { ok: false, msg: "Ese código ya caducó." };
  if (row.username !== username)
    return { ok: false, msg: "Ese código no pertenece a tu cuenta." };

  await db
    .prepare("UPDATE user_codes SET claimed = 1, claimed_at = ? WHERE code = ? AND claimed = 0")
    .bind(now, code)
    .run();

  return {
    ok: true,
    msg: "¡Código canjeado! Tienes 30 minutos de acceso directo extra.",
    code,
  };
}

/** Puntos extra de un usuario (para el detalle del ranking). */
export async function getExtraPoints(username: string): Promise<number> {
  const db = await getDb();
  await ensureSchema(db);
  const row = (await db
    .prepare("SELECT points FROM ranking_points WHERE username = ?")
    .bind(normalizeUsername(username))
    .first()) as { points?: number } | null;
  return row?.points ?? 0;
}

/* ------------------------------------------------------------
   Pase de alpha
   El usuario hace clic en un botón nuestro → /api/codes/go le
   guarda un pase en una cookie y lo manda a alpha. Al volver de
   alpha a /codigos, ese pase se canjea por 1 código.

   Así el flujo funciona aunque alpha quite el "Referer" (es lo que
   pasaba antes y dejaba al usuario en un bucle sin código).
   ------------------------------------------------------------ */
export const ALPHA_PASS_TTL_MS = 30 * 60 * 1000;

/** Cookie httpOnly con el pase de alpha. */
export const ALPHA_PASS_COOKIE = "persons_alpha_pass";

/**
 * Cookie que marca hasta cuándo este navegador NO puede conseguir
 * códigos gratis por la vía "referer" (llegada directa desde alpha).
 *
 * Sin esto, recargar la página generaba un código nuevo cada vez
 * (document.referrer sigue siendo el link de alpha), así que el
 * usuario se llevaba códigos gratis sin ver los anuncios.
 */
export const ALPHA_FREE_COOKIE = "persons_alpha_free_until";

/** Tiempo de espera para la vía referer (15 minutos). */
export const ALPHA_FREE_COOLDOWN_MS = 15 * 60 * 1000;

/** Origen del pase: "b" = botón nuestro, "r" = referer de alpha. */
export type AlphaPassOrigin = "b" | "r";

/**
 * A qué sirve el pase: "codigos" (puntos del ranking) o "ruleta" (giros).
 * El tiempo acumulado de anuncios se guarda aparte para cada uno, así
 * que los dos sistemas son independientes.
 */
export type AlphaPassKind = "codigos" | "ruleta";

/**
 * Tiempo mínimo que el usuario tiene que tener acumulado de anuncios
 * para que el pase valga (39 segundos).
 *
 * IMPORTANTE: el tiempo se **acumula**. Si los anuncios de una
 * campaña salen rápido, el usuario no se queda bloqueado: cada vez
 * que vuelve de alpha, el tiempo visto se suma al que ya tenía y
 * cuando llega al mínimo recibe su código.
 *
 * Se puede cambiar con la variable ALPHA_MIN_DWELL_SEC (segundos).
 */
export const ALPHA_MIN_DWELL_MS = 39 * 1000;

/** Tiempo mínimo real (con la opción de cambiarlo por variable de entorno). */
export function getAlphaMinDwellMs(): number {
  const env = process.env as Record<string, string | undefined>;
  const raw = Number(env.ALPHA_MIN_DWELL_SEC);
  if (Number.isFinite(raw) && raw >= 10) return Math.round(raw * 1000);
  return ALPHA_MIN_DWELL_MS;
}

/**
 * Tiempo mínimo de UNA visita para que esa visita cuente. Por debajo
 * de esto el usuario se ha saltado los anuncios (no cuenta nada).
 */
export const ALPHA_MIN_STEP_MS = 10 * 1000;

/** Tiempo máximo que cuenta una sola visita (10 minutos). */
export const ALPHA_MAX_STEP_MS = 10 * 60 * 1000;

/** Cuánto tiempo se guarda el tiempo acumulado (2 horas). */
const ALPHA_WAIT_TTL_MS = 2 * 60 * 60 * 1000;

/** Texto para los avisos: "3 minutos" / "45 segundos". */
export function describeAlphaDwell(): string {
  return formatDuration(getAlphaMinDwellMs());
}

/** Formatea un tiempo: "2 min 15 s" / "45 s" / "1 min". */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;

  if (minutes === 0) return `${seconds} s`;
  if (seconds === 0) return `${minutes} min`;
  return `${minutes} min ${seconds} s`;
}

/**
 * Tiempo máximo: si el usuario tarda más de 10 minutos en volver, el
 * pase ya está caducado (pulse el botón otra vez).
 */
export const ALPHA_MAX_DWELL_MS = 10 * 60 * 1000;

/** Resultado de canjear un pase de alpha. */
export type AlphaPassResult = {
  ok: boolean;
  /** Motivo del fallo: "too_fast" = volvió antes de tiempo. */
  reason?: "too_fast" | "invalid";
  /** Cuánto tiempo de anuncios le falta (si reason = "too_fast"). */
  remainingMs?: number;
  /** Campaña del pase (normal = 2 pts, bonus = 3-4 pts). */
  campaign?: AlphaPassCampaign;
};

function randomPassToken(): string {
  return (
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  );
}

/**
 * Crea un pase de alpha (un solo uso) y devuelve su token.
 * origin = "b" (botón nuestro) | "r" (llegada directa por referer).
 * kind = "codigos" | "ruleta" (para qué sirve el pase).
 * campaign = "normal" | "bonus" (método de puntos elegido).
 */
export async function createAlphaPass(
  ip?: string | null,
  origin: AlphaPassOrigin = "b",
  kind: AlphaPassKind = "codigos",
  campaign: AlphaPassCampaign = "normal",
  from?: string | null
): Promise<string> {
  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const token = `${origin}:${kind === "ruleta" ? "r" : "c"}:${randomPassToken()}`;
  const ipHash = await hashIp(ip);
  /* La ruleta nunca usa el método especial: sus pases son normales. */
  const passCampaign: AlphaPassCampaign =
    kind === "codigos" && campaign === "bonus" ? "bonus" : "normal";

  await db
    .prepare(
      `INSERT INTO alpha_passes (token, ip_hash, created_at, expires_at, used, campaign, from_page)
       VALUES (?, ?, ?, ?, 0, ?, ?)`
    )
    .bind(token, ipHash, now, now + ALPHA_PASS_TTL_MS, passCampaign, from ?? null)
    .run();

  return token;
}

/**
 * ¿Hubo un pase por referer hace poco? Sirve para que recargar la
 * página no regale códigos extra (mínimo 1 minuto entre códigos
 * si el usuario no pasó por nuestro botón).
 *
 * NOTA: la vía del referer está **desactivada** (sólo cuenta el botón
 * oficial). Esta función se queda por si hay que reactivarla.
 */
export async function hasRecentRefererPass(
  ip?: string | null,
  withinMs = 60 * 1000
): Promise<boolean> {
  const ipHash = await hashIp(ip);
  if (!ipHash) return false;

  const db = await getDb();
  await ensureSchema(db);

  const row = (await db
    .prepare(
      `SELECT token FROM alpha_passes
       WHERE ip_hash = ? AND token LIKE 'r:%' AND created_at > ?
       LIMIT 1`
    )
    .bind(ipHash, Date.now() - withinMs)
    .first()) as { token?: string } | null;

  return Boolean(row?.token);
}

/** Tiempo acumulado de anuncios de esta IP (para este tipo de código). */
async function getWaited(
  db: Db,
  ipHash: string | null,
  kind: AlphaPassKind,
  now: number
): Promise<number> {
  if (!ipHash) return 0;

  const row = (await db
    .prepare("SELECT waited_ms, updated_at FROM alpha_wait WHERE ip_hash = ? AND kind = ?")
    .bind(ipHash, kind)
    .first()) as { waited_ms?: number; updated_at?: number } | null;

  if (!row) return 0;

  /* Si lleva mucho tiempo sin tocarlo, se reinicia (no vale de hace
     días). */
  if (now - Number(row.updated_at ?? 0) > ALPHA_WAIT_TTL_MS) {
    await db
      .prepare("DELETE FROM alpha_wait WHERE ip_hash = ? AND kind = ?")
      .bind(ipHash, kind)
      .run();
    return 0;
  }

  return Number(row.waited_ms ?? 0);
}

/** Suma tiempo al acumulado y devuelve el total. */
async function addWaited(
  db: Db,
  ipHash: string | null,
  kind: AlphaPassKind,
  ms: number,
  now: number
): Promise<number> {
  if (!ipHash || ms <= 0) return getWaited(db, ipHash, kind, now);

  const total = Math.min(
    getAlphaMinDwellMs() * 2,
    (await getWaited(db, ipHash, kind, now)) + ms
  );

  await db
    .prepare(
      `INSERT INTO alpha_wait (ip_hash, kind, waited_ms, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(ip_hash, kind) DO UPDATE SET
         waited_ms = excluded.waited_ms,
         updated_at = excluded.updated_at`
    )
    .bind(ipHash, kind, total, now)
    .run();

  return total;
}

/** Resetea el tiempo acumulado (el usuario ya recibió su código). */
async function clearWaited(db: Db, ipHash: string | null, kind: AlphaPassKind): Promise<void> {
  if (!ipHash) return;
  await db
    .prepare("DELETE FROM alpha_wait WHERE ip_hash = ? AND kind = ?")
    .bind(ipHash, kind)
    .run();
}

/**
 * Consume un pase de alpha (1 código por pase).
 * Los pases usados o caducados no sirven.
 *
 * Los pases de nuestro botón ("b:") sólo valen si el usuario ha
 * acumulado ALPHA_MIN_DWELL_MS (3 minutos) de anuncios. El tiempo se
 * **va sumando** entre visitas: si una campaña sale rápida, el usuario
 * ve los anuncios otra vez y el tiempo se acumula, hasta que llega al
 * mínimo y recibe su código.
 *
 * Si vuelve antes de tiempo, el pase se quema (tiene que pulsar el
 * botón otra vez) pero el tiempo que sí ha visto se guarda.
 */
export async function consumeAlphaPass(
  token: string | null | undefined,
  ip?: string | null
): Promise<AlphaPassResult & { from?: string | null }> {
  if (!token) return { ok: false, reason: "invalid" };

  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const row = (await db
    .prepare("SELECT * FROM alpha_passes WHERE token = ?")
    .bind(token)
    .first()) as
    | {
        token: string;
        ip_hash: string | null;
        created_at: number;
        expires_at: number;
        used: number;
        campaign?: string | null;
        from_page?: string | null;
      }
    | null;

  if (!row) return { ok: false, reason: "invalid" };
  if (row.used) return { ok: false, reason: "invalid" };
  if (row.expires_at <= now) return { ok: false, reason: "invalid" };

  const ipHash = await hashIp(ip);

  /* La IP debe coincidir; si el móvil cambia de IP durante la
     visita a los anuncios, se acepta el pase si es muy reciente. */
  if (row.ip_hash) {
    if (!ipHash || (ipHash !== row.ip_hash && now - row.created_at > 5 * 60 * 1000)) {
      return { ok: false, reason: "invalid" };
    }
  }

  const kind: AlphaPassKind = row.token.startsWith("b:r:") ? "ruleta" : "codigos";

  /* Campaña guardada al crear el pase. Los pases antiguos no tienen
     la columna: valen como normales. */
  const campaign: AlphaPassCampaign =
    kind === "codigos" && row.campaign === "bonus" ? "bonus" : "normal";

  /* Tiempo en alpha: sólo se exige en los pases de nuestro botón
     (en el respaldo por referer no sabemos cuándo empezó el anuncio). */
  if (row.token.startsWith("b:")) {
    const minDwell = getAlphaMinDwellMs();
    const dwell = now - row.created_at;

    const burn = async () => {
      await db
        .prepare("UPDATE alpha_passes SET used = 1 WHERE token = ? AND used = 0")
        .bind(row.token)
        .run();
    };

    /* Visita demasiado corta: no cuenta nada (se saltó los anuncios). */
    if (dwell < ALPHA_MIN_STEP_MS) {
      await burn();
      return { ok: false, reason: "too_fast", remainingMs: minDwell, campaign };
    }

    /* Esta visita cuenta (con tope de 10 min por visita). */
    const total = await addWaited(
      db,
      ipHash,
      kind,
      Math.min(dwell, ALPHA_MAX_STEP_MS),
      now
    );

    /* Todavía no ha visto suficiente: el tiempo se queda guardado. */
    if (total < minDwell) {
      await burn();
      return {
        ok: false,
        reason: "too_fast",
        remainingMs: minDwell - total,
        campaign,
      };
    }
  }

  const result = (await db
    .prepare("UPDATE alpha_passes SET used = 1 WHERE token = ? AND used = 0")
    .bind(token)
    .run()) as { meta?: { changes?: number } } | null;

  const changes = result?.meta?.changes ?? 0;

  /* Código entregado → el tiempo acumulado se reinicia. */
  if (changes > 0) await clearWaited(db, ipHash, kind);

  return {
    ok: changes > 0,
    reason: changes > 0 ? undefined : "invalid",
    campaign: changes > 0 ? campaign : undefined,
    from: changes > 0 ? (row.from_page ?? null) : undefined,
  };
}

/** Crea las tablas de códigos/puntos si no existen (idempotente). */
export async function ensureCodesSchema(): Promise<void> {
  const db = await getDb();
  await ensureSchema(db);

  await ensureRankingResetOnce(db);
}
