/* ============================================================
   Perfil público (servidor).

   Guarda la foto de perfil en la tabla `accounts` de D1 para que
   aparezca en el ranking y en /perfil/[username]. La cuenta se
   identifica sólo por el nombre de usuario (igual que el resto de
   la web), así que el endpoint es público.
   ============================================================ */

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1DatabaseLike } from "@/lib/d1-types";
import { MAX_PROFILE_PHOTO_CHARS } from "@/lib/profile-constants";

type Db = D1DatabaseLike;

export class ProfileError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ProfileError";
    this.status = status;
  }
}

export function normalizeProfileUsername(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 40);
}

/**
 * Valida el data URL de la foto. Sólo se aceptan imágenes raster
 * (JPEG/PNG/WebP); nunca SVG, para evitar contenido activo.
 */
export function normalizeProfilePhoto(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const photo = value.trim();
  if (photo.length < 100 || photo.length > MAX_PROFILE_PHOTO_CHARS) return null;
  if (photo.includes("<")) return null;

  const comma = photo.indexOf(",");
  if (comma < 0) return null;

  const header = photo.slice(0, comma).toLowerCase();
  const allowed =
    header === "data:image/jpeg;base64" ||
    header === "data:image/jpg;base64" ||
    header === "data:image/png;base64" ||
    header === "data:image/webp;base64";
  if (!allowed) return null;

  const payload = photo.slice(comma + 1);
  if (payload.length < 20) return null;

  return photo;
}

let schemaPromise: Promise<void> | null = null;

async function ensureAccountsSchema(db: Db): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS accounts (
             username TEXT PRIMARY KEY,
             profile_photo TEXT,
             downloads INTEGER NOT NULL DEFAULT 0,
             updated_at TEXT
           )`
        )
        .run();
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

export async function savePublicProfilePhoto(input: {
  username: unknown;
  profilePhoto: unknown;
}): Promise<{ username: string; profilePhoto: string }> {
  const username = normalizeProfileUsername(input.username);
  if (!username) {
    throw new ProfileError("Falta el nombre de usuario.");
  }

  const profilePhoto = normalizeProfilePhoto(input.profilePhoto);
  if (!profilePhoto) {
    throw new ProfileError(
      "La foto no es válida o es demasiado grande. Vuelve a elegirla."
    );
  }

  const { env } = await getCloudflareContext();
  const db = env.DB;
  if (!db) {
    throw new ProfileError("Base de datos no disponible.", 503);
  }

  await ensureAccountsSchema(db);

  await db
    .prepare(
      `INSERT INTO accounts (username, profile_photo, downloads, updated_at)
       VALUES (?, ?, 0, datetime('now'))
       ON CONFLICT(username) DO UPDATE SET
         profile_photo = excluded.profile_photo,
         updated_at = datetime('now')`
    )
    .bind(username, profilePhoto)
    .run();

  return { username, profilePhoto };
}
