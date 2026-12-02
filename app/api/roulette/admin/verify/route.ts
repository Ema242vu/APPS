/* ============================================================
   POST /api/roulette/admin/verify

   Comprueba si un código de premio es real:
   - existe en la ruleta
   - a qué usuario pertenece
   - qué premio es
   - si ya fue entregado

   Requiere sesión de admin válida.
   ============================================================ */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_TOKEN_COOKIE,
  getAdminSecret,
  verifyAdminToken,
} from "@/lib/referrals/admin-token";
import { verifyPrizeCode } from "@/lib/roulette-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get(ADMIN_TOKEN_COOKIE)?.value ??
      request.headers.get("x-admin-token");
    const sessionId = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

    let secret: string;
    try {
      secret = getAdminSecret();
    } catch {
      return NextResponse.json(
        { error: "Falta configurar ADMIN_SECRET_KEY en las variables de entorno." },
        { status: 503 }
      );
    }

    if (!token || !sessionId) {
      return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });
    }

    const payload = await verifyAdminToken(token, secret);
    if (!payload || payload.sid !== sessionId) {
      return NextResponse.json({ error: "Sesión expirada. Vuelve a entrar." }, { status: 401 });
    }

    let body: { code?: string } = {};
    try {
      body = (await request.json()) as { code?: string };
    } catch {
      body = {};
    }

    const result = await verifyPrizeCode(body.code ?? "");
    return NextResponse.json(result);
  } catch (error) {
    try {
      console.error(`[roulette-admin-verify]: ${String(error)}`);
    } catch {}
    return NextResponse.json(
      { error: "Error al verificar el código." },
      { status: 500 }
    );
  }
}
