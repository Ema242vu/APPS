/* ============================================================
   GET /api/ranking/profile?username=...

   Perfil PÚBLICO de una cuenta. Devuelve:
   - Puntos totales del ranking y los canjes registrados (con hora).
   - Giros de la ruleta: total y cada giro con su hora.
   - Códigos obtenidos con los anuncios (para el ranking o para
     girar), con su hora.

   No expone los códigos en sí, ni IPs, ni ningún dato privado.
   No necesita sesión: cualquiera puede consultarlo.
   ============================================================ */

import { NextResponse } from "next/server";
import { ensureCodesSchema } from "@/lib/codes-server";
import { ensureMissionsSchema, getMissionPublicSummary } from "@/lib/missions-server";
import { ensureRouletteSchema } from "@/lib/roulette-server";

export const dynamic = "force-dynamic";

type AccountRow = {
  username?: string;
  profile_photo?: string | null;
  points?: number;
};

type PointAggRow = {
  total?: number;
  first_at?: number | null;
  last_at?: number | null;
};

type PointRow = {
  points?: number;
  source?: string | null;
  created_at?: number;
};

type SpinAggRow = {
  total?: number;
  first_at?: number | null;
  last_at?: number | null;
};

type SpinRow = {
  created_at?: number;
};

type CodeAggRow = {
  total?: number;
  roulette?: number;
  first_at?: number | null;
  last_at?: number | null;
};

type CodeRow = {
  created_at?: number;
  purpose?: string | null;
};

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("username") ?? "";
  const username = raw.trim().slice(0, 40);
  if (!username) {
    return NextResponse.json({ error: "Falta el usuario." }, { status: 400 });
  }

  try {
    await ensureCodesSchema().catch(() => {});
    await ensureMissionsSchema().catch(() => {});
    await ensureRouletteSchema().catch(() => {});

    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext();
    const db = env.DB;
    if (!db) {
      return NextResponse.json(
        { error: "Base de datos no disponible." },
        { status: 503 }
      );
    }

    /* Cuenta (para el avatar) + puntos. Si `accounts` no existiera,
       se cae a `ranking_points` para no perder el perfil. */
    let account: AccountRow | null = null;
    try {
      account = await db
        .prepare(
          `SELECT a.username, a.profile_photo, COALESCE(p.points, 0) AS points
           FROM accounts a
           LEFT JOIN ranking_points p ON p.username = a.username
           WHERE a.username = ?
           LIMIT 1`
        )
        .bind(username)
        .first<AccountRow>();
    } catch {
      /* La tabla accounts no existe o falló: se intenta el respaldo. */
    }

    if (!account) {
      const pointsRow = await db
        .prepare(
          "SELECT username, points FROM ranking_points WHERE username = ? LIMIT 1"
        )
        .bind(username)
        .first<{ username?: string; points?: number }>();

      if (!pointsRow) {
        return NextResponse.json(
          { error: "Perfil no encontrado." },
          { status: 404 }
        );
      }

      account = {
        username: pointsRow.username,
        profile_photo: null,
        points: pointsRow.points,
      };
    }

    /* Puntos: total, canjes registrados y últimos movimientos. */
    const pointAgg = await db
      .prepare(
        `SELECT COUNT(*) AS total,
                MIN(created_at) AS first_at,
                MAX(created_at) AS last_at
         FROM ranking_point_events
         WHERE username = ?`
      )
      .bind(username)
      .first<PointAggRow>();

    const pointRows = await db
      .prepare(
        `SELECT points, source, created_at
         FROM ranking_point_events
         WHERE username = ?
         ORDER BY created_at DESC
         LIMIT 100`
      )
      .bind(username)
      .all<PointRow>();

    /* Ruleta: contador total + cada giro (los tickets guardan la hora). */
    const spinCounter = await db
      .prepare("SELECT spins FROM roulette_spins WHERE username = ? LIMIT 1")
      .bind(username)
      .first<{ spins?: number }>();

    const spinAgg = await db
      .prepare(
        `SELECT COUNT(*) AS total,
                MIN(created_at) AS first_at,
                MAX(created_at) AS last_at
         FROM roulette_tickets
         WHERE username = ?`
      )
      .bind(username)
      .first<SpinAggRow>();

    const spinRows = await db
      .prepare(
        `SELECT created_at
         FROM roulette_tickets
         WHERE username = ?
         ORDER BY created_at DESC
         LIMIT 50`
      )
      .bind(username)
      .all<SpinRow>();

    /* Códigos obtenidos: totales por tipo, primera/última vez y últimos. */
    const codeAgg = await db
      .prepare(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN purpose = 'ruleta' THEN 1 ELSE 0 END), 0) AS roulette,
                MIN(created_at) AS first_at,
                MAX(created_at) AS last_at
         FROM user_codes
         WHERE username = ?`
      )
      .bind(username)
      .first<CodeAggRow>();

    const codeRows = await db
      .prepare(
        `SELECT created_at, purpose
         FROM user_codes
         WHERE username = ?
         ORDER BY created_at DESC
         LIMIT 50`
      )
      .bind(username)
      .all<CodeRow>();

    const points = Number(account.points ?? 0);
    const ticketTotal = Number(spinAgg?.total ?? 0);
    const spins = Math.max(Number(spinCounter?.spins ?? 0), ticketTotal);

    const codeTotal = Number(codeAgg?.total ?? 0);
    const codeRoulette = Math.min(
      codeTotal,
      Math.max(0, Number(codeAgg?.roulette ?? 0))
    );
    const codeRanking = Math.max(0, codeTotal - codeRoulette);
    const missions = await getMissionPublicSummary(username).catch(() => null);

    return NextResponse.json({
      username: String(account.username ?? username),
      profilePhoto:
        typeof account.profile_photo === "string" ? account.profile_photo : null,
      points,
      pointClaims: Number(pointAgg?.total ?? 0),
      firstPointAt: pointAgg?.first_at ?? null,
      lastPointAt: pointAgg?.last_at ?? null,
      pointEvents: (pointRows.results ?? []).map((row) => ({
        points: Number(row.points ?? 0),
        source: row.source === "mision" ? "mision" : "codigo",
        createdAt: Number(row.created_at ?? 0),
      })),
      missions: missions ?? {
        started: false,
        completedDays: 0,
        completed: false,
        reward: null,
        rewardStatus: null,
        totalDone: 0,
        totalMissions: 35,
      },
      spins,
      firstSpinAt: spinAgg?.first_at ?? null,
      lastSpinAt: spinAgg?.last_at ?? null,
      spinEvents: (spinRows.results ?? []).map((row) => ({
        createdAt: Number(row.created_at ?? 0),
      })),
      codes: {
        total: codeTotal,
        ranking: codeRanking,
        roulette: codeRoulette,
        firstAt: codeAgg?.first_at ?? null,
        lastAt: codeAgg?.last_at ?? null,
        events: (codeRows.results ?? []).map((row) => ({
          createdAt: Number(row.created_at ?? 0),
          purpose: row.purpose === "ruleta" ? "ruleta" : "codigos",
        })),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo cargar el perfil." },
      { status: 503 }
    );
  }
}
