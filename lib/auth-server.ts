/* ============================================================
   Autenticación de cuentas (servidor).

   Antes la cuenta era sólo un nombre en localStorage y cualquier
   persona podía usarlo para canjear puntos o cambiar la foto. Ahora:

   - Cada cuenta tiene una contraseña con hash PBKDF2 + sal.
   - Al entrar se crea una sesión aleatoria en D1; el navegador sólo
     guarda un token en una cookie httpOnly.
   - Las acciones sensibles usan la sesión del servidor, nunca un
     nombre enviado por el cliente.
   ============================================================ */

import { cookies } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1DatabaseLike } from "@/lib/d1-types";

type Db = D1DatabaseLike;

export const AUTH_SESSION_COOKIE = "persons_session";
export const AUTH_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const PBKDF2_ITERATIONS = 100_000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 8;

export type AuthUser = {
  id: string;
  username: string;
  createdAt: string;
  profilePhoto?: string;
  downloads: number;
};

type AuthUserRow = {
  username?: string;
  account_id?: string;
  user_created?: number;
  profile_photo?: string | null;
  downloads?: number;
  expires_at?: number;
};

export class AuthError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

let schemaPromise: Promise<void> | null = null;

async function getDb(): Promise<Db> {
  const { env } = await getCloudflareContext();
  const db = env.DB;
  if (!db) throw new AuthError("Base de datos no disponible.", 503);
  return db;
}

const AUTH_SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS accounts (
     username TEXT PRIMARY KEY,
     profile_photo TEXT,
     downloads INTEGER NOT NULL DEFAULT 0,
     updated_at TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS auth_users (
     username TEXT PRIMARY KEY,
     account_id TEXT NOT NULL,
     password_hash TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS auth_sessions (
     token_hash TEXT PRIMARY KEY,
     username TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     expires_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_auth_sessions_user
     ON auth_sessions (username, expires_at DESC)`,
  `CREATE TABLE IF NOT EXISTS auth_attempts (
     key TEXT PRIMARY KEY,
     failures INTEGER NOT NULL,
     reset_at INTEGER NOT NULL
   )`,
];

async function ensureSchema(db: Db): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      if (typeof db.batch === "function") {
        await db.batch(AUTH_SCHEMA_SQL.map((sql) => db.prepare(sql)));
        return;
      }
      for (const sql of AUTH_SCHEMA_SQL) {
        await db.prepare(sql).run();
      }
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

/* ------------------------------------------------------------
   Utilidades de credenciales
   ------------------------------------------------------------ */

export function normalizeAuthUsername(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 40);
}

function validateNewUsername(username: string): void {
  if (username.length < 2 || username.length > 40) {
    throw new AuthError("El nombre debe tener entre 2 y 40 caracteres.", 400);
  }
  if (/[\u0000-\u001f\u007f<>/\\]/u.test(username)) {
    throw new AuthError("Ese nombre contiene caracteres no permitidos.", 400);
  }
}

function validatePassword(password: string): void {
  if (password.length < 8) {
    throw new AuthError("La contraseña debe tener al menos 8 caracteres.", 400);
  }
  if (password.length > 128) {
    throw new AuthError("La contraseña es demasiado larga.", 400);
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(value.length / 4) * 4,
    "="
  );
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function derivePassword(password: string, salt: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
    },
    key,
    256
  );
  return new Uint8Array(bits);
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePassword(password, salt);
  return [
    "pbkdf2-sha256",
    String(PBKDF2_ITERATIONS),
    bytesToBase64Url(salt),
    bytesToBase64Url(hash),
  ].join("$");
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10_000) return false;

  const salt = base64UrlToBytes(parts[2]);
  const expected = base64UrlToBytes(parts[3]);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as BufferSource,
      iterations,
    },
    key,
    expected.length * 8
  );
  return constantTimeEqual(new Uint8Array(bits), expected);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/* ------------------------------------------------------------
   Sesiones
   ------------------------------------------------------------ */

async function createSession(
  db: Db,
  username: string
): Promise<{ token: string; expiresAt: number }> {
  const token = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const expiresAt = now + AUTH_SESSION_TTL_MS;

  await db
    .prepare("DELETE FROM auth_sessions WHERE username = ? AND expires_at <= ?")
    .bind(username, now)
    .run();

  await db
    .prepare(
      `INSERT INTO auth_sessions (token_hash, username, created_at, expires_at)
       VALUES (?, ?, ?, ?)`
    )
    .bind(tokenHash, username, now, expiresAt)
    .run();

  return { token, expiresAt };
}

export async function setAuthCookie(token: string, expiresAt: number): Promise<void> {
  const store = await cookies();
  store.set(AUTH_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
    priority: "high",
  });
}

export async function clearAuthCookie(): Promise<void> {
  const store = await cookies();
  store.delete(AUTH_SESSION_COOKIE);
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(AUTH_SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = await getDb();
  await ensureSchema(db);
  const tokenHash = await sha256Hex(token);
  const now = Date.now();

  const row = (await db
    .prepare(
      `SELECT s.username, s.expires_at, u.account_id, u.created_at AS user_created,
              a.profile_photo, a.downloads
       FROM auth_sessions s
       JOIN auth_users u ON u.username = s.username
       LEFT JOIN accounts a ON a.username = s.username
       WHERE s.token_hash = ? AND s.expires_at > ?
       LIMIT 1`
    )
    .bind(tokenHash, now)
    .first<AuthUserRow>()) as AuthUserRow | null;

  if (!row?.username) return null;

  return {
    id: String(row.account_id ?? row.username),
    username: row.username,
    createdAt: new Date(Number(row.user_created) || now).toISOString(),
    profilePhoto:
      typeof row.profile_photo === "string" && row.profile_photo
        ? row.profile_photo
        : undefined,
    downloads: Number(row.downloads ?? 0),
  };
}

async function getAuthUser(
  db: Db,
  username: string
): Promise<AuthUser | null> {
  const row = (await db
    .prepare(
      `SELECT u.username, u.account_id, u.created_at AS user_created,
              a.profile_photo, a.downloads
       FROM auth_users u
       LEFT JOIN accounts a ON a.username = u.username
       WHERE u.username = ?
       LIMIT 1`
    )
    .bind(username)
    .first<AuthUserRow>()) as AuthUserRow | null;

  if (!row?.username) return null;

  return {
    id: String(row.account_id ?? row.username),
    username: row.username,
    createdAt: new Date(Number(row.user_created) || Date.now()).toISOString(),
    profilePhoto:
      typeof row.profile_photo === "string" && row.profile_photo
        ? row.profile_photo
        : undefined,
    downloads: Number(row.downloads ?? 0),
  };
}

/* ------------------------------------------------------------
   Registro, login y contraseña
   ------------------------------------------------------------ */

export async function registerUser(input: {
  username: unknown;
  password: unknown;
}): Promise<{ account: AuthUser; token: string; expiresAt: number; migrated: boolean }> {
  const username = normalizeAuthUsername(input.username);
  const password = typeof input.password === "string" ? input.password : "";
  validateNewUsername(username);
  validatePassword(password);

  const db = await getDb();
  await ensureSchema(db);

  const already = await db
    .prepare("SELECT username FROM auth_users WHERE username = ? LIMIT 1")
    .bind(username)
    .first();
  if (already) {
    throw new AuthError(
      "Ese nombre ya está protegido. Inicia sesión con su contraseña.",
      409,
      "ALREADY_PROTECTED"
    );
  }

  const legacy = await db
    .prepare("SELECT username FROM accounts WHERE username = ? LIMIT 1")
    .bind(username)
    .first();

  const passwordHash = await hashPassword(password);
  const now = Date.now();
  const accountId = crypto.randomUUID();

  try {
    await db
      .prepare(
        `INSERT INTO auth_users
           (username, account_id, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(username, accountId, passwordHash, now, now)
      .run();
  } catch {
    throw new AuthError(
      "Ese nombre acaba de ser protegido por otra persona. Prueba con otro.",
      409,
      "ALREADY_PROTECTED"
    );
  }

  await db
    .prepare(
      `INSERT INTO accounts (username, profile_photo, downloads, updated_at)
       VALUES (?, NULL, 0, datetime('now'))
       ON CONFLICT(username) DO NOTHING`
    )
    .bind(username)
    .run();

  const session = await createSession(db, username);
  const account = await getAuthUser(db, username);
  if (!account) throw new AuthError("No se pudo crear la cuenta.", 500);

  return { account, ...session, migrated: Boolean(legacy) };
}

async function attemptKey(username: string, ip: string | null): Promise<string> {
  return (await sha256Hex(`${username.toLowerCase()}:${ip || "sin-ip"}`)).slice(0, 48);
}

async function assertCanAttempt(db: Db, key: string): Promise<void> {
  const now = Date.now();
  const row = (await db
    .prepare("SELECT failures, reset_at FROM auth_attempts WHERE key = ?")
    .bind(key)
    .first<{ failures?: number; reset_at?: number }>()) as
    | { failures?: number; reset_at?: number }
    | null;

  if (
    row &&
    Number(row.reset_at ?? 0) > now &&
    Number(row.failures ?? 0) >= MAX_LOGIN_FAILURES
  ) {
    throw new AuthError(
      "Demasiados intentos fallidos. Espera 15 minutos y vuelve a probar.",
      429,
      "RATE_LIMITED"
    );
  }
}

async function recordFailure(db: Db, key: string): Promise<void> {
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO auth_attempts (key, failures, reset_at)
       VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         failures = CASE WHEN auth_attempts.reset_at <= ? THEN 1
                         ELSE auth_attempts.failures + 1 END,
         reset_at = CASE WHEN auth_attempts.reset_at <= ? THEN excluded.reset_at
                         ELSE auth_attempts.reset_at END`
    )
    .bind(key, now + LOGIN_WINDOW_MS, now, now)
    .run();
}

export async function loginUser(input: {
  username: unknown;
  password: unknown;
  ip?: string | null;
}): Promise<{ account: AuthUser; token: string; expiresAt: number }> {
  const username = normalizeAuthUsername(input.username);
  const password = typeof input.password === "string" ? input.password : "";
  if (!username) throw new AuthError("Escribe tu nombre de usuario.", 400);
  if (!password) throw new AuthError("Escribe tu contraseña.", 400);

  const db = await getDb();
  await ensureSchema(db);

  const row = (await db
    .prepare("SELECT password_hash FROM auth_users WHERE username = ? LIMIT 1")
    .bind(username)
    .first<{ password_hash?: string }>()) as
    | { password_hash?: string }
    | null;

  if (!row?.password_hash) {
    const legacy = await db
      .prepare("SELECT username FROM accounts WHERE username = ? LIMIT 1")
      .bind(username)
      .first();
    if (legacy) {
      throw new AuthError(
        "Esta cuenta es antigua y aún no tiene contraseña. Usa «Proteger mi cuenta» para crear una.",
        409,
        "SET_PASSWORD"
      );
    }
    throw new AuthError("Usuario o contraseña incorrectos.", 401, "INVALID");
  }

  const key = await attemptKey(username, input.ip ?? null);
  await assertCanAttempt(db, key);

  const valid = await verifyPassword(password, row.password_hash);
  if (!valid) {
    await recordFailure(db, key);
    throw new AuthError("Usuario o contraseña incorrectos.", 401, "INVALID");
  }

  await db.prepare("DELETE FROM auth_attempts WHERE key = ?").bind(key).run();
  const session = await createSession(db, username);
  const account = await getAuthUser(db, username);
  if (!account) throw new AuthError("No se pudo cargar la cuenta.", 500);

  return { account, ...session };
}

export async function changePassword(input: {
  username: string;
  currentPassword: unknown;
  newPassword: unknown;
}): Promise<{ account: AuthUser; token: string; expiresAt: number }> {
  const currentPassword =
    typeof input.currentPassword === "string" ? input.currentPassword : "";
  const newPassword =
    typeof input.newPassword === "string" ? input.newPassword : "";
  if (!currentPassword) throw new AuthError("Escribe tu contraseña actual.", 400);
  validatePassword(newPassword);

  const db = await getDb();
  await ensureSchema(db);

  const row = (await db
    .prepare("SELECT password_hash FROM auth_users WHERE username = ? LIMIT 1")
    .bind(input.username)
    .first<{ password_hash?: string }>()) as
    | { password_hash?: string }
    | null;

  if (!row?.password_hash) {
    throw new AuthError("No se encontró la cuenta.", 404);
  }

  const valid = await verifyPassword(currentPassword, row.password_hash);
  if (!valid) {
    throw new AuthError("La contraseña actual no es correcta.", 401);
  }
  if (currentPassword === newPassword) {
    throw new AuthError("La nueva contraseña debe ser diferente.", 400);
  }

  const passwordHash = await hashPassword(newPassword);
  const now = Date.now();

  await db
    .prepare(
      "UPDATE auth_users SET password_hash = ?, updated_at = ? WHERE username = ?"
    )
    .bind(passwordHash, now, input.username)
    .run();

  /* Se cierran las demás sesiones; esta pestaña recibe una nueva. */
  await db
    .prepare("DELETE FROM auth_sessions WHERE username = ?")
    .bind(input.username)
    .run();

  const session = await createSession(db, input.username);
  const account = await getAuthUser(db, input.username);
  if (!account) throw new AuthError("No se pudo cargar la cuenta.", 500);

  return { account, ...session };
}

export async function logoutUser(): Promise<void> {
  const store = await cookies();
  const token = store.get(AUTH_SESSION_COOKIE)?.value;
  if (token) {
    try {
      const db = await getDb();
      await ensureSchema(db);
      const tokenHash = await sha256Hex(token);
      await db
        .prepare("DELETE FROM auth_sessions WHERE token_hash = ?")
        .bind(tokenHash)
        .run();
    } catch {
      /* La cookie se borra igualmente. */
    }
  }
  await clearAuthCookie();
}

export function getRequestIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}
