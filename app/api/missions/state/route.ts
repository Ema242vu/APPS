/* ============================================================
   GET /api/missions/state

   Estado privado de la racha de misiones de la cuenta logueada.
   ============================================================ */

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { getMissionState } from "@/lib/missions-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "Inicia sesión para ver tus misiones." },
        { status: 401 }
      );
    }

    const state = await getMissionState(session.username);
    return NextResponse.json(
      { ok: true, state },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    try {
      console.error("[missions-state]", String(error));
    } catch {}
    return NextResponse.json(
      { error: "No se pudieron cargar las misiones." },
      { status: 500 }
    );
  }
}
