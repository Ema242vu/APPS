/* ============================================================
   API del ranking de puntos.

   Devuelve la lista de usuarios ordenada por puntos.

   IMPORTANTE: desde ahora SOLO cuentan los puntos de los links de
   alpha que se dan en el ranking. El método normal da 2 puntos por
   código; el especial da 3 puntos (40% de probabilidad de 4). Las
   descargas de apps y la ruleta NO suman nada al ranking.

   Los puntos viven en la tabla ranking_points (ver ensureCodesSchema).
   Si por lo que sea no existiera, la API cae en una consulta de
   respaldo sobre accounts para que el ranking NUNCA aparezca vacío.
   ============================================================ */

import { NextResponse } from "next/server";
import { ensureCodesSchema } from "@/lib/codes-server";

export const dynamic = "force-dynamic";

type Row = {
  username: string;
  profile_photo?: string | null;
  points?: number;
  bonus?: number;
  downloads?: number;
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
                  COALESCE(p.points, 0) AS points
           FROM accounts a
           LEFT JOIN ranking_points p ON p.username = a.username
           WHERE a.username = ?`
        )
        .bind(user)
        .first()) as Row | null;

      const points = Number(row?.points ?? 0);

      return NextResponse.json(
        row
          ? {
              ...row,
              points,
              downloads: points,
              verifiedDownloads: 0,
              bonus: points,
            }
          : { username: user, points: 0, downloads: 0, verifiedDownloads: 0, bonus: 0 }
      );
    }

    /* Lista general (top 50).
       La base es `accounts` (TODAS las personas aparecen, aunque tengan
       0 puntos) y sólo los puntos de los códigos de alpha cuentan:
       las descargas de apps no suman nada. */
    const { results } = await db
      .prepare(
        `SELECT a.username, a.profile_photo, a.downloads, a.updated_at,
                COALESCE(p.points, 0) AS points
         FROM accounts a
         LEFT JOIN ranking_points p ON p.username = a.username
         ORDER BY points DESC, a.downloads DESC, a.username ASC
         LIMIT 50`
      )
      .all();

    const rows = (results ?? []) as Row[];
    return NextResponse.json(
      rows.map((row) => {
        const points = Number(row.points ?? 0);
        return {
          ...row,
          points,
          downloads: points,
          verifiedDownloads: 0,
          bonus: points,
        };
      })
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
            ? { ...row, points: downloads, downloads, verifiedDownloads: 0, bonus: downloads }
            : { username: user, points: 0, downloads: 0, verifiedDownloads: 0, bonus: 0 }
        );
      }

      const { results } = await db
        .prepare(
          "SELECT username, profile_photo, downloads, updated_at FROM accounts ORDER BY downloads DESC LIMIT 50"
        )
        .all();
      const rows = (results ?? []) as Row[];
      return NextResponse.json(
        rows.map((row) => {
          const downloads = Number(row?.downloads ?? 0);
          return {
            ...row,
            points: downloads,
            downloads,
            verifiedDownloads: 0,
            bonus: downloads,
          };
        })
      );
    } catch {
      return NextResponse.json([], { status: 200 });
    }
  }
}
