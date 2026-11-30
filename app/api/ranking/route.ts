/* ============================================================
   API del ranking de descargas.

   Devuelve la lista de usuarios ordenada por puntos:
   descargas verificadas + puntos extra por códigos de alpha.

   IMPORTANTE: la tabla ranking_points se crea sola la primera vez
   (ver ensureCodesSchema). Si por lo que sea no existiera, la API
   cae en una consulta de respaldo para que el ranking NUNCA
   aparezca vacío.
   ============================================================ */

import { NextResponse } from "next/server";
import { ensureCodesSchema } from "@/lib/codes-server";

export const dynamic = "force-dynamic";

type Row = {
  username: string;
  profile_photo?: string | null;
  downloads?: number;
  bonus?: number;
  updated_at?: string;
};

export async function GET(req: Request) {
  const user = new URL(req.url).searchParams.get("user");

  try {
    /* Asegura que existan las tablas de puntos (idempotente). */
    await ensureCodesSchema();
  } catch {
    /* Si falla, seguimos: la consulta de respaldo no necesita la tabla. */
  }

  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext();
    const db = env.DB;
    if (!db) return NextResponse.json([], { status: 200 });

    /* Detalle de un usuario concreto. */
    if (user) {
      const row = (await db
        .prepare(
          `SELECT a.username, a.profile_photo, a.downloads, a.updated_at,
                  COALESCE(p.points, 0) AS bonus
           FROM accounts a
           LEFT JOIN ranking_points p ON p.username = a.username
           WHERE a.username = ?`
        )
        .bind(user)
        .first()) as Row | null;

      const bonus = Number(row?.bonus ?? 0);
      const downloads = Number(row?.downloads ?? 0);

      return NextResponse.json(
        row
          ? {
              ...row,
              downloads: downloads + bonus,
              verifiedDownloads: downloads,
              bonus,
            }
          : { username: user, downloads: bonus, verifiedDownloads: 0, bonus }
      );
    }

    /* Lista general (top 50). */
    const { results } = await db
      .prepare(
        `SELECT a.username, a.profile_photo, a.downloads, a.updated_at,
                COALESCE(p.points, 0) AS bonus,
                (a.downloads + COALESCE(p.points, 0)) AS total
         FROM accounts a
         LEFT JOIN ranking_points p ON p.username = a.username
         ORDER BY total DESC LIMIT 50`
      )
      .all();

    const rows = (results ?? []) as Row[];
    return NextResponse.json(
      rows.map((row) => ({
        ...row,
        downloads: Number(row.downloads ?? 0) + Number(row.bonus ?? 0),
        verifiedDownloads: Number(row.downloads ?? 0),
        bonus: Number(row.bonus ?? 0),
      }))
    );
  } catch {
    /* Respaldo: sólo la tabla accounts (el ranking nunca se pierde). */
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const { env } = await getCloudflareContext();
      const db = env.DB;
      if (!db) return NextResponse.json([], { status: 200 });

      if (user) {
        const row = (await db
          .prepare("SELECT username, profile_photo, downloads, updated_at FROM accounts WHERE username = ?")
          .bind(user)
          .first()) as Row | null;
        const downloads = Number(row?.downloads ?? 0);
        return NextResponse.json(
          row
            ? { ...row, downloads, verifiedDownloads: downloads, bonus: 0 }
            : { username: user, downloads: 0, verifiedDownloads: 0, bonus: 0 }
        );
      }

      const { results } = await db
        .prepare(
          "SELECT username, profile_photo, downloads, updated_at FROM accounts ORDER BY downloads DESC LIMIT 50"
        )
        .all();
      const rows = (results ?? []) as Row[];
      return NextResponse.json(
        rows.map((row) => ({
          ...row,
          downloads: Number(row.downloads ?? 0),
          verifiedDownloads: Number(row.downloads ?? 0),
          bonus: 0,
        }))
      );
    } catch {
      return NextResponse.json([], { status: 200 });
    }
  }
}
