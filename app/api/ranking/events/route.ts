/* ============================================================
   GET /api/ranking/events

   Historial PÚBLICO de puntos reclamados: cada fila es una suma de
   puntos (código de alpha) con su hora exacta (milisegundos UTC) y
   el usuario que los recibió.

   No necesita sesión: cualquiera puede consultarlo.
   ============================================================ */

import { NextResponse } from "next/server";
import { ensureCodesSchema } from "@/lib/codes-server";

export const dynamic = "force-dynamic";

type Row = {
  username?: string;
  points?: number;
  source?: string;
  created_at?: number;
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get("limit");
  const requested = raw === null ? Number.NaN : Number(raw);
  const limit = Number.isFinite(requested)
    ? Math.min(Math.max(Math.trunc(requested), 1), 100)
    : 50;

  try {
    await ensureCodesSchema();
  } catch {
    /* Si falla el esquema, se intenta la consulta igualmente. */
  }

  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext();
    const db = env.DB;
    if (!db) return NextResponse.json([], { status: 200 });

    const { results } = await db
      .prepare(
        `SELECT username, points, source, created_at
         FROM ranking_point_events
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .bind(limit)
      .all();

    const rows = (results ?? []) as Row[];
    return NextResponse.json(
      rows.map((row) => ({
        username: row.username ?? "",
        points: Number(row.points ?? 0),
        source: row.source === "mision" ? "mision" : "codigo",
        createdAt: Number(row.created_at ?? 0),
      }))
    );
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}
