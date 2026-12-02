/* ============================================================
   POST /api/roulette/admin/list

   Panel de administración de la ruleta: lista de premios + stats.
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
import {
  getAdminRouletteStats,
  listAdminPrizes,
} from "@/lib/roulette-server";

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

    let body: { search?: string } = {};
    try {
      body = (await request.json()) as { search?: string };
    } catch {
      body = {};
    }

    const [stats, listado] = await Promise.all([
      getAdminRouletteStats(),
      listAdminPrizes({ search: body.search ?? "" }),
    ]);

    return NextResponse.json({ stats, listado });
  } catch (error) {
    try {
      console.error(`[roulette-admin-list]: ${String(error)}`);
    } catch {}
    return NextResponse.json(
      { error: "Error al obtener los premios de la ruleta." },
      { status: 500 }
    );
  }
}
