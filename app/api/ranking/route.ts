import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { env } = await getCloudflareContext();
    const user = new URL(req.url).searchParams.get("user");
    const db = env.DB;
    if (!db) return NextResponse.json([], { status: 200 });

    /* Descargas verificadas + puntos por códigos de un usuario concreto. */
    if (user) {
      const row = await db
        .prepare(
          `SELECT a.username, a.profile_photo, a.downloads, a.updated_at,
                  COALESCE(p.points, 0) AS bonus
           FROM accounts a
           LEFT JOIN ranking_points p ON p.username = a.username
           WHERE a.username = ?`
        )
        .bind(user)
        .first();
      const bonus = Number((row as { bonus?: number } | null)?.bonus ?? 0);
      const downloads = Number((row as { downloads?: number } | null)?.downloads ?? 0);
      return NextResponse.json(
        row
          ? { ...row, downloads: downloads + bonus, verifiedDownloads: downloads, bonus }
          : { username: user, downloads: bonus, verifiedDownloads: 0, bonus }
      );
    }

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
    const rows = (results ?? []) as Array<{
      downloads?: number;
      bonus?: number;
      [key: string]: unknown;
    }>;
    return NextResponse.json(
      rows.map((row) => ({
        ...row,
        downloads: Number(row.downloads ?? 0) + Number(row.bonus ?? 0),
      }))
    );
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}
