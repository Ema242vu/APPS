/* ============================================================
   Clic final de descarga.

   GET /api/download/go?sid=...&t=...&link=1

   Aquí es donde se concede el punto del ranking: el servidor
   comprueba la sesión (token de un solo uso, pasos completados,
   límites anti-abuso) y sólo entonces redirige al enlace oficial.
   Si el usuario no llega a este endpoint, no cuenta nada.
   ============================================================ */

import { NextResponse } from "next/server";
import { consumeSession, RankError } from "@/lib/ranking-server";
import { resolveDownloadTarget } from "@/lib/apps";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sid = url.searchParams.get("sid") || "";
  const token = url.searchParams.get("t") || "";
  const link = url.searchParams.get("link") === "2" ? "2" : "1";

  const home = new URL("/", req.url);

  try {
    const { session, counted } = await consumeSession({
      sessionId: sid,
      goToken: token,
    });

    const target = resolveDownloadTarget(session.slug, link);
    if (!target) {
      home.searchParams.set("dl", "error");
      return NextResponse.redirect(home, 302);
    }

    const response = NextResponse.redirect(target, 302);
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    response.headers.set("Pragma", "no-cache");
    response.headers.set("X-Ranking-Counted", counted ? "1" : "0");
    return response;
  } catch (error) {
    home.searchParams.set("dl", "error");
    if (error instanceof RankError) {
      home.searchParams.set("motivo", error.message.slice(0, 120));
    }
    return NextResponse.redirect(home, 302);
  }
}
