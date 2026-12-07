/* ============================================================
   POST /api/missions/claim

   Completa la siguiente misión del día canjeando un código de alpha.
   La cuenta se obtiene de la sesión segura; nunca del cliente.
   ============================================================ */

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { claimMissionCode } from "@/lib/missions-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { code?: unknown } = {};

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
        { ok: false, msg: "Tu sesión caducó. Inicia sesión de nuevo." },
        { status: 401 }
      );
    }

    const result = await claimMissionCode({
      username: session.username,
      code: typeof body.code === "string" ? body.code : "",
      profilePhoto: session.profilePhoto ?? null,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    try {
      console.error("[missions-claim]", String(error));
    } catch {}
    return NextResponse.json(
      { ok: false, msg: "No se pudo completar la misión. Inténtalo de nuevo." },
      { status: 500 }
    );
  }
}
