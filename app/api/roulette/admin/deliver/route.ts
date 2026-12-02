/* ============================================================
   POST /api/roulette/admin/deliver

   Marca un premio como entregado (o lo devuelve a pendiente).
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
import { setPrizeDelivered } from "@/lib/roulette-server";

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

    let body: { code?: string; delivered?: boolean } = {};
    try {
      body = (await request.json()) as { code?: string; delivered?: boolean };
    } catch {
      body = {};
    }

    const result = await setPrizeDelivered(
      body.code ?? "",
      body.delivered === undefined ? true : Boolean(body.delivered)
    );

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    try {
      console.error(`[roulette-admin-deliver]: ${String(error)}`);
    } catch {}
    return NextResponse.json(
      { error: "Error al actualizar el premio." },
      { status: 500 }
    );
  }
}
