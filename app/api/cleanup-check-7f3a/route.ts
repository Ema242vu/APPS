import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";

const CLEANUP_TOKEN = "b1f7c9e4a2d84f6b9c3e7a1d5f8b2c6e";
const TEST_USERNAME = "SecCheckZeta7";

export async function POST(request: Request) {
  if (request.headers.get("x-cleanup-token") !== CLEANUP_TOKEN) {
    return NextResponse.json({ error: "No encontrado." }, { status: 404 });
  }

  const { env } = await getCloudflareContext();
  const db = env.DB;
  if (!db) {
    return NextResponse.json({ error: "Sin base de datos." }, { status: 503 });
  }

  const tables = [
    "auth_sessions",
    "auth_users",
    "roulette_spins",
    "roulette_tickets",
    "roulette_prizes",
    "user_codes",
    "ranking_point_events",
    "ranking_points",
    "download_sessions",
    "accounts",
  ];

  const results: Record<string, string> = {};
  for (const table of tables) {
    try {
      await db
        .prepare(`DELETE FROM ${table} WHERE username = ?`)
        .bind(TEST_USERNAME)
        .run();
      results[table] = "ok";
    } catch (error) {
      results[table] = String(error).slice(0, 120);
    }
  }

  return NextResponse.json({ ok: true, username: TEST_USERNAME, results });
}
