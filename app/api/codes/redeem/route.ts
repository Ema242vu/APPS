/* ============================================================
   POST /api/codes/redeem

   Canjea un código generado en /codigos por 30 minutos sin
   pasos. La cuenta sale de la sesión segura del servidor.
   ============================================================ */

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { CodeError, redeemCode } from "@/lib/codes-server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { code?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { ok: false, msg: "Inicia sesión para canjear códigos." },
        { status: 401 }
      );
    }

    const result = await redeemCode({
      code: body.code ?? "",
      username: session.username,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    if (error instanceof CodeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "No se pudo canjear el código." }, { status: 500 });
  }
}
