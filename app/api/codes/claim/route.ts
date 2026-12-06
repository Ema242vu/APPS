/* ============================================================
   POST /api/codes/claim

   Canjea un código A MANO y suma sus puntos al ranking. La cuenta
   se obtiene de la sesión segura; el nombre del cliente se ignora.
   ============================================================ */

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { CodeError, claimCodePoints } from "@/lib/codes-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { code?: string } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        {
          ok: false,
          msg: "Tu sesión ha caducado. Inicia sesión de nuevo en Cuenta para canjear el código.",
        },
        { status: 401 }
      );
    }

    const result = await claimCodePoints({
      code: body.code ?? "",
      username: session.username,
      profilePhoto: session.profilePhoto ?? null,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    if (error instanceof CodeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    try {
      console.error("[codes-claim]", String(error));
    } catch {}
    return NextResponse.json(
      { error: "No se pudo canjear el código." },
      { status: 500 }
    );
  }
}
