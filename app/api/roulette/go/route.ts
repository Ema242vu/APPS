/* ============================================================
   GET /api/roulette/go

   El botón "conseguir código para girar" apunta aquí:
   1. Crea un pase de alpha de un solo uso (D1) en la cookie.
   2. Redirige (302) a uno de los links rotativos de alpha (los
      mismos que usa el ranking).
   3. Alpha devuelve al usuario a /codigos; como el pase es de la
      ruleta, /codigos lo manda a /ruleta sin gastarlo, y allí se
      canjea por un código de giro.
   ============================================================ */

import { NextResponse } from "next/server";
import { ALPHA_PASS_COOKIE, ALPHA_PASS_TTL_MS, createAlphaPass } from "@/lib/codes-server";
import { getAlphaLink } from "@/lib/alpha-config";

export const dynamic = "force-dynamic";

function getIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

export async function GET(req: Request) {
  /* El mismo sistema que el ranking: se elige uno de los links
     rotativos de ALPHA_LINKS para repartir el tráfico. */
  const alphaLink = getAlphaLink();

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
