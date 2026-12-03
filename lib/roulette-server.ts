/* ============================================================
   Ruleta de premios — lógica de servidor (Cloudflare D1).

   Reglas:
   1. Cada giro necesita un código (el que se consigue después de
      ver los anuncios de alpha). 1 código = 1 giro.
   2. El premio lo decide el servidor (nada deTrucos en el cliente).
   3. Cada 250 giros de la misma persona se entrega un regalo
      garantizado.
   4. El dibujo tiene 80 sectores, pero el sorteo es ponderado: los
      premios salen en total un ROULETTE_PRIZE_CHANCE % (2%) y el
      resto es "Nada". Cada premio, por tanto, 0,25%.

   Tablas:
   - roulette_spins   → nº de giros por cuenta
   - roulette_tickets → códigos ya usados para girar
   - roulette_prizes  → premios entregados
   ============================================================ */

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1DatabaseLike } from "@/lib/d1-types";
import { hashIp } from "@/lib/ranking-server";
import {
  ensureCodesSchema,
  generateCode,
} from "@/lib/codes-server";
import {
  ROULETTE_GIFT,
  ROULETTE_GIFT_EVERY,
  ROULETTE_PRIZE_CHANCE,
  ROULETTE_SEGMENTS,
} from "@/lib/roulette-constants";

type Db = D1DatabaseLike;

export class RouletteError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "RouletteError";
    this.status = status;
  }
}

export type RoulettePrize = {
  code: string;
  label: string;
  kind: "nada" | "robux" | "diamantes" | "regalo";
  amount: number;
  spins: number;
  createdAt: number;
  delivered?: boolean;
  deliveredAt?: number | null;
};

export type SpinResult = {
  /** Índice del sector (0-19) donde paró la ruleta. */
  index: number;
  /** Premio del sector. */
  prize: { kind: RoulettePrize["kind"]; amount: number; label: string; code: string | null };
  /** Giros totales de la cuenta. */
  spins: number;
  /** Giros que faltan para el siguiente regalo garantizado. */
  nextGiftIn: number;
  /** Premio del regalo garantizado (si este giro lo desbloqueó). */
  gift: { label: string; code: string } | null;
};

let schemaPromise: Promise<void> | null = null;

async function getDb(): Promise<Db> {
  const { env } = await getCloudflareContext();
  const db = env.DB;
  if (!db) throw new RouletteError("Base de datos no disponible", 503);
  return db;
}

/**
 * Esquema de la ruleta en una lista: se ejecuta con un solo
 * `db.batch` para no gastar el tiempo de CPU del Worker en cada
 * arranque en frío (el plan gratuito de Cloudflare devuelve el
 * error 1102 si se pasa).
 */
const ROULETTE_SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS roulette_spins (
     username TEXT PRIMARY KEY,
     spins INTEGER NOT NULL DEFAULT 0,
     updated_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS roulette_tickets (
     code TEXT PRIMARY KEY,
     username TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     ip_hash TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS roulette_prizes (
     id TEXT PRIMARY KEY,
     username TEXT NOT NULL,
     code TEXT NOT NULL,
     label TEXT NOT NULL,
     kind TEXT NOT NULL,
     amount INTEGER NOT NULL DEFAULT 0,
     spins INTEGER NOT NULL DEFAULT 0,
     created_at INTEGER NOT NULL,
     delivered INTEGER NOT NULL DEFAULT 0,
     delivered_at INTEGER
   )`,
  `CREATE INDEX IF NOT EXISTS idx_roulette_prizes_user
     ON roulette_prizes (username, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_roulette_tickets_user
     ON roulette_tickets (username, created_at)`,
];

async function ensureSchema(db: Db): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      let batchDone = false;

      /* Camino rápido: todo el esquema en un solo viaje a D1. */
      if (typeof db.batch === "function") {
        try {
          await db.batch(ROULETTE_SCHEMA_SQL.map((sql) => db.prepare(sql)));
          batchDone = true;
        } catch (error) {
          try {
            console.error(`[roulette-schema] batch: ${String(error)}`);
          } catch {}
        }
      }

      /* Respaldo para entornos sin `batch` (o si el batch falla). */
      if (!batchDone) {
        for (const sql of ROULETTE_SCHEMA_SQL) {
          await db.prepare(sql).run();
        }
      }

      /* Si la tabla ya existía sin las columnas nuevas, se añaden. */
      await ensureColumns(db, "roulette_prizes", [
        { name: "delivered", type: "INTEGER NOT NULL DEFAULT 0" },
        { name: "delivered_at", type: "INTEGER" },
      ]);
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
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

/** Crea las tablas de la ruleta si no existen (idempotente). */
export async function ensureRouletteSchema(): Promise<void> {
  const db = await getDb();
  await ensureSchema(db);
  await ensureCodesSchema();
}

function normalizeUsername(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 40);
}

function normalizeCode(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().toUpperCase().slice(0, 40);
}

/* Alfabeto sin caracteres ambiguos (0/O, 1/I/L). */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomSuffix(length = 6): string {
  let out = "";
  const values = new Uint32Array(length);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(values);
  }
  for (let i = 0; i < length; i += 1) {
    const n = values[i] ?? Math.floor(Math.random() * 0xffffffff);
    out += ALPHABET[n % ALPHABET.length];
  }
  return out;
}

/** Índices de los sectores que son premio y de los que son "Nada". */
const PRIZE_INDICES: number[] = [];
const NOTHING_INDICES: number[] = [];
ROULETTE_SEGMENTS.forEach((seg, i) => {
  if (seg.kind === "nada") NOTHING_INDICES.push(i);
  else PRIZE_INDICES.push(i);
});

/** Número aleatorio entero en [0, max). */
function randomInt(max: number): number {
  if (max <= 1) return 0;
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    return (value[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

/**
 * Elige el sector ganador. El dibujo tiene 80 sectores, pero el
 * sorteo es ponderado: casi siempre sale "Nada". Cuando toca premio,
 * se elige uno de los 8 sectores de premio al azar (así la ruleta
 * puede caer en cualquiera de ellos).
 */
function pickSegment(): number {
  if (randomInt(100) < ROULETTE_PRIZE_CHANCE && PRIZE_INDICES.length > 0) {
    return PRIZE_INDICES[randomInt(PRIZE_INDICES.length)];
  }
  if (NOTHING_INDICES.length === 0) return randomInt(ROULETTE_SEGMENTS.length);
  return NOTHING_INDICES[randomInt(NOTHING_INDICES.length)];
}

function prizeCode(kind: RoulettePrize["kind"], amount: number): string {
  if (kind === "regalo") return `PREMIO-GIFT-${randomSuffix(6)}`;
  if (kind === "robux") return `PREMIO-RBX${amount}-${randomSuffix(6)}`;
  if (kind === "diamantes") return `PREMIO-DIA${amount}-${randomSuffix(6)}`;
  return "";
}

/**
 * Crea un código para girar (el mismo sistema que /codigos: tras ver
 * los anuncios de alpha).
 *
 * El código es de la ruleta ("ruleta"): NO da puntos de ranking y NO
 * sirve para canjearlos. Girar tampoco suma puntos.
 */
export async function createSpinTicket(input: {
  username: string;
  accountId?: string | null;
  profilePhoto?: string | null;
  ip?: string | null;
}): Promise<{ code: string; points: number }> {
  const username = normalizeUsername(input.username);
  if (!username) throw new RouletteError("Crea tu cuenta para girar.", 400);

  const result = await generateCode(
    {
      username,
      accountId: input.accountId ?? null,
      profilePhoto: input.profilePhoto ?? null,
      ip: input.ip ?? null,
    },
    { rankingPoints: 0, purpose: "ruleta" }
  );

  return { code: result.code, points: 0 };
}

/**
 * Código de la ruleta válido del usuario que todavía no se ha usado
 * para girar.
 *
 * OJO: sólo los códigos de la ruleta ("ruleta"). Los códigos de
 * /codigos (los que dan puntos al ranking) NO sirven para girar: cada
 * cosa va por separado.
 */
export async function getAvailableCode(username: string): Promise<string | null> {
  const user = normalizeUsername(username);
  if (!user) return null;

  const db = await getDb();
  await ensureSchema(db);
  await ensureCodesSchema();

  try {
    const row = (await db
      .prepare(
        `SELECT code FROM user_codes
         WHERE username = ? AND expires_at > ?
           AND purpose = 'ruleta'
           AND code NOT IN (SELECT code FROM roulette_tickets)
         ORDER BY created_at DESC LIMIT 1`
      )
      .bind(user, Date.now())
      .first()) as { code?: string } | null;

    return row?.code ?? null;
  } catch (error) {
    /* Si la columna 'purpose' no existiera, se devuelve null (el
       código llega igualmente por /api/roulette/code). */
    try {
      console.error(`[roulette] getAvailableCode: ${String(error)}`);
    } catch {}
    return null;
  }
}

/** Giros totales de una cuenta. */
export async function getSpinCount(username: string): Promise<number> {
  const user = normalizeUsername(username);
  if (!user) return 0;

  const db = await getDb();
  await ensureSchema(db);

  const row = (await db
    .prepare("SELECT spins FROM roulette_spins WHERE username = ?")
    .bind(user)
    .first()) as { spins?: number } | null;

  return Number(row?.spins ?? 0);
}

/** Premios entregados a una cuenta (los últimos). */
export async function getPrizes(username: string): Promise<RoulettePrize[]> {
  const user = normalizeUsername(username);
  if (!user) return [];

  const db = await getDb();
  await ensureSchema(db);

  const { results } = await db
    .prepare(
      `SELECT code, label, kind, amount, spins, created_at, delivered
       FROM roulette_prizes WHERE username = ?
       ORDER BY created_at DESC LIMIT 25`
    )
    .bind(user)
    .all();

  const rows = (results ?? []) as Array<{
    code?: string;
    label?: string;
    kind?: string;
    amount?: number;
    spins?: number;
    created_at?: number;
    delivered?: number;
  }>;

  return rows.map((row) => ({
    code: row.code ?? "",
    label: row.label ?? "",
    kind: (row.kind as RoulettePrize["kind"]) ?? "nada",
    amount: Number(row.amount ?? 0),
    spins: Number(row.spins ?? 0),
    createdAt: Number(row.created_at ?? 0),
    delivered: Number(row.delivered ?? 0) === 1,
  }));
}

/**
 * Gira la ruleta: consume el código, cuenta el giro y devuelve el
 * premio. El premio grande se decide en el servidor.
 */
export async function spinRoulette(input: {
  code: string;
  username: string;
  ip?: string | null;
}): Promise<SpinResult> {
  const code = normalizeCode(input.code);
  const username = normalizeUsername(input.username);

  if (!code) throw new RouletteError("Escribe un código para girar.", 400);
  if (!username) throw new RouletteError("Inicia sesión para girar.", 400);

  const db = await getDb();
  await ensureSchema(db);
  await ensureCodesSchema();

  const now = Date.now();

  /* 1) El código existe, es del usuario y no ha caducado. */
  const row = (await db
    .prepare("SELECT * FROM user_codes WHERE code = ?")
    .bind(code)
    .first()) as
    | { code: string; username: string; expires_at: number; purpose?: string | null }
    | null;

  if (!row)
    throw new RouletteError(
      "Ese código no existe. Consigue uno nuevo viendo los anuncios de alpha.",
      404
    );
  if (row.username !== username)
    throw new RouletteError("Ese código no pertenece a tu cuenta.", 403);
  if (row.expires_at <= now)
    throw new RouletteError("Ese código ya caducó. Pide uno nuevo.", 410);

  /* Los códigos de /codigos (los del ranking) NO sirven para girar:
     cada cosa va por separado. */
  if (row.purpose && row.purpose !== "ruleta")
    throw new RouletteError(
      "Ese código es de los puntos del ranking. Para girar necesitas un código de la ruleta (ver anuncios).",
      400
    );

  /* 2) Un código = un giro (no se puede reutilizar). */
  const ipHash = await hashIp(input.ip);
  try {
    await db
      .prepare(
        `INSERT INTO roulette_tickets (code, username, created_at, ip_hash)
         VALUES (?, ?, ?, ?)`
      )
      .bind(code, username, now, ipHash)
      .run();
  } catch {
    throw new RouletteError("Ese código ya se usó en un giro.", 409);
  }

  /* 2b) La ruleta NO da puntos de ranking: los dos sistemas van
         separados. El código sólo se marca como usado para que no se
         pueda reutilizar. */
  try {
    await db
      .prepare("UPDATE user_codes SET points = ? WHERE code = ?")
      .bind(0, code)
      .run();
  } catch {
    /* si falla, el giro sigue funcionando */
  }

  /* 3) Contador de giros de la cuenta. */
  const current = (await db
    .prepare("SELECT spins FROM roulette_spins WHERE username = ?")
    .bind(username)
    .first()) as { spins?: number } | null;

  const spins = Number(current?.spins ?? 0) + 1;

  await db
    .prepare(
      `INSERT INTO roulette_spins (username, spins, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(username) DO UPDATE SET
         spins = excluded.spins,
         updated_at = excluded.updated_at`
    )
    .bind(username, spins, now)
    .run();

  /* 4) El premio lo decide el servidor. */
  const index = pickSegment();
  const segment = ROULETTE_SEGMENTS[index];

  let prize: SpinResult["prize"] = {
    kind: segment.kind,
    amount: segment.amount,
    label: segment.label,
    code: null,
  };

  if (segment.kind !== "nada") {
    const pCode = prizeCode(segment.kind, segment.amount);
    await db
      .prepare(
        `INSERT INTO roulette_prizes
           (id, username, code, label, kind, amount, spins, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `${pCode}-${now}`,
        username,
        pCode,
        segment.label,
        segment.kind,
        segment.amount,
        spins,
        now
      )
      .run();
    prize = { ...prize, code: pCode };
  }

  /* 5) Regalo garantizado cada 250 giros.
        El servidor sortea UNA sola de las dos opciones:
        400 Robux o 510 Diamantes (nunca las dos). */
  let gift: SpinResult["gift"] = null;
  if (spins % ROULETTE_GIFT_EVERY === 0) {
    const options = ROULETTE_GIFT.options;
    const option = options[Math.floor(Math.random() * options.length)];
    const gCode = prizeCode("regalo", option.amount);
    await db
      .prepare(
        `INSERT INTO roulette_prizes
           (id, username, code, label, kind, amount, spins, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `${gCode}-${now}`,
        username,
        gCode,
        option.label,
        "regalo",
        option.amount,
        spins,
        now
      )
      .run();
    gift = { label: option.label, code: gCode };
  }

  const nextGiftIn = ROULETTE_GIFT_EVERY - (spins % ROULETTE_GIFT_EVERY);

  return { index, prize, spins, nextGiftIn, gift };
}

/* ============================================================
   Panel de administración
   ============================================================ */

export type AdminPrizeRow = {
  code: string;
  username: string;
  label: string;
  kind: string;
  amount: number;
  spins: number;
  createdAt: number;
  delivered: boolean;
  deliveredAt: number | null;
};

export type AdminRouletteStats = {
  girosTotales: number;
  cuentas: number;
  premiosTotales: number;
  robux: number;
  diamantes: number;
  regalos: number;
  pendientes: number;
  entregados: number;
};

function mapPrizeRow(row: {
  code?: string;
  username?: string;
  label?: string;
  kind?: string;
  amount?: number;
  spins?: number;
  created_at?: number;
  delivered?: number;
  delivered_at?: number | null;
}): AdminPrizeRow {
  return {
    code: row.code ?? "",
    username: row.username ?? "",
    label: row.label ?? "",
    kind: row.kind ?? "nada",
    amount: Number(row.amount ?? 0),
    spins: Number(row.spins ?? 0),
    createdAt: Number(row.created_at ?? 0),
    delivered: Number(row.delivered ?? 0) === 1,
    deliveredAt: row.delivered_at ?? null,
  };
}

/** Lista de premios para el panel (con búsqueda opcional). */
export async function listAdminPrizes(options?: {
  search?: string;
  limit?: number;
}): Promise<AdminPrizeRow[]> {
  const db = await getDb();
  await ensureSchema(db);

  const limit = Math.min(Math.max(options?.limit ?? 200, 1), 500);
  const search = (options?.search ?? "").trim().toUpperCase();

  const { results } = await db
    .prepare(
      `SELECT code, username, label, kind, amount, spins, created_at, delivered, delivered_at
       FROM roulette_prizes
       WHERE ? = '' OR code LIKE ? OR UPPER(username) LIKE ?
       ORDER BY created_at DESC LIMIT ?`
    )
    .bind(search, `%${search}%`, `%${search}%`, limit)
    .all();

  return ((results ?? []) as Array<Record<string, unknown>>).map((row) =>
    mapPrizeRow(row as Parameters<typeof mapPrizeRow>[0])
  );
}

/** Comprueba si un código de premio es real y a quién pertenece. */
export async function verifyPrizeCode(code: string): Promise<{
  real: boolean;
  prize?: AdminPrizeRow;
  reason?: string;
}> {
  const normalized = normalizeCode(code);
  if (!normalized) return { real: false, reason: "Código vacío." };

  const db = await getDb();
  await ensureSchema(db);

  const row = (await db
    .prepare(
      `SELECT code, username, label, kind, amount, spins, created_at, delivered, delivered_at
       FROM roulette_prizes WHERE code = ?`
    )
    .bind(normalized)
    .first()) as Record<string, unknown> | null;

  if (!row) return { real: false, reason: "Ese código no existe en la ruleta." };

  return { real: true, prize: mapPrizeRow(row as Parameters<typeof mapPrizeRow>[0]) };
}

/** Marca un premio como entregado (o lo devuelve a pendiente). */
export async function setPrizeDelivered(
  code: string,
  delivered: boolean
): Promise<{ ok: boolean; msg: string; prize?: AdminPrizeRow }> {
  const normalized = normalizeCode(code);
  if (!normalized) return { ok: false, msg: "Código vacío." };

  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  await db
    .prepare(
      "UPDATE roulette_prizes SET delivered = ?, delivered_at = ? WHERE code = ?"
    )
    .bind(delivered ? 1 : 0, delivered ? now : null, normalized)
    .run();

  const row = (await db
    .prepare(
      `SELECT code, username, label, kind, amount, spins, created_at, delivered, delivered_at
       FROM roulette_prizes WHERE code = ?`
    )
    .bind(normalized)
    .first()) as Record<string, unknown> | null;

  if (!row) return { ok: false, msg: "Ese código no existe en la ruleta." };

  return {
    ok: true,
    msg: delivered ? "Premio marcado como entregado." : "Premio marcado como pendiente.",
    prize: mapPrizeRow(row as Parameters<typeof mapPrizeRow>[0]),
  };
}

/** Estadísticas globales de la ruleta para el panel. */
export async function getAdminRouletteStats(): Promise<AdminRouletteStats> {
  const db = await getDb();
  await ensureSchema(db);

  const spins = (await db
    .prepare("SELECT COUNT(*) AS cuentas, COALESCE(SUM(spins), 0) AS giros FROM roulette_spins")
    .first()) as { cuentas?: number; giros?: number } | null;

  const prizes = (await db
    .prepare(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE
                WHEN kind = 'robux' THEN amount
                WHEN kind = 'regalo' AND label LIKE '%Robux%' THEN amount
                ELSE 0 END), 0) AS robux,
              COALESCE(SUM(CASE
                WHEN kind = 'diamantes' THEN amount
                WHEN kind = 'regalo' AND label LIKE '%Diamantes%' THEN amount
                ELSE 0 END), 0) AS diamantes,
              COALESCE(SUM(CASE WHEN kind = 'regalo' THEN 1 ELSE 0 END), 0) AS regalos,
              COALESCE(SUM(CASE WHEN delivered = 1 THEN 1 ELSE 0 END), 0) AS entregados
       FROM roulette_prizes`
    )
    .first()) as {
    total?: number;
    robux?: number;
    diamantes?: number;
    regalos?: number;
    entregados?: number;
  } | null;

  const total = Number(prizes?.total ?? 0);
  const entregados = Number(prizes?.entregados ?? 0);

  return {
    girosTotales: Number(spins?.giros ?? 0),
    cuentas: Number(spins?.cuentas ?? 0),
    premiosTotales: total,
    robux: Number(prizes?.robux ?? 0),
    diamantes: Number(prizes?.diamantes ?? 0),
    regalos: Number(prizes?.regalos ?? 0),
    entregados,
    pendientes: Math.max(0, total - entregados),
  };
}
