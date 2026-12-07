/* ============================================================
   POST /api/missions/start

   Empieza la racha de 7 días y guarda la recompensa elegida:
   80 Robux o 100 diamantes.
   ============================================================ */

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { startMissionChallenge } from "@/lib/missions-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { reward?: unknown } = {};

  try {
    const parsed = (await request.json()) as unknown;
    body =
      parsed && typeof parsed === "object"
        ? (parsed as typeof body)
        : {};
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { ok: false, msg: "Inicia sesión para empezar la racha." },
        { status: 401 }
      );
    }

    const result = await startMissionChallenge(session.username, body.reward);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    try {
      console.error("[missions-start]", String(error));
    } catch {}
    return NextResponse.json(
      { ok: false, msg: "No se pudo empezar la racha." },
      { status: 500 }
    );
  }
}
