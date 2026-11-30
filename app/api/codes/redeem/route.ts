/* ============================================================
   POST /api/codes/redeem

   Canjea un código generado en /codigos por 30 minutos sin
   pasos de verificación. Un código = un canje.
   ============================================================ */

import { NextResponse } from "next/server";
import { CodeError, redeemCode } from "@/lib/codes-server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { code?: string; username?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const result = await redeemCode({
      code: body.code ?? "",
      username: body.username ?? "",
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    if (error instanceof CodeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "No se pudo canjear el código." }, { status: 500 });
  }
}
