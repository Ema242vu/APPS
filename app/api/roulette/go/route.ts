/* ============================================================
   GET /api/roulette/go

   El botón "conseguir código para girar" apunta aquí:
   1. Crea un pase de alpha de un solo uso (D1) en la cookie.
   2. Redirige (302) al link de alpha de la ruleta.
   3. Alpha devuelve al usuario a /ruleta, donde el pase se canjea
      por un código y ya puede girar.
   ============================================================ */

import { NextResponse } from "next/server";
import { ALPHA_PASS_COOKIE, ALPHA_PASS_TTL_MS, createAlphaPass } from "@/lib/codes-server";
import { getRouletteAlphaLink } from "@/lib/alpha-config";

export const dynamic = "force-dynamic";

function getIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

export async function GET(req: Request) {
  const alphaLink = getRouletteAlphaLink();

  try {
    const token = await createAlphaPass(getIp(req), "b", "ruleta");

    const res = NextResponse.redirect(alphaLink, 302);
    res.cookies.set(ALPHA_PASS_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: Math.floor(ALPHA_PASS_TTL_MS / 1000),
    });
    return res;
  } catch {
    return NextResponse.redirect(alphaLink, 302);
  }
}
