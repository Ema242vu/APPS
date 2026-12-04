/* ============================================================
   GET /api/codes/go

   Los botones de puntos (ranking, cuenta, /codigos) apuntan aquí.
   Esta ruta:

   1. Crea un pase de alpha de un solo uso (D1) y lo guarda en una
      cookie httpOnly.
   2. Redirige (302) al link de alpha, donde el usuario ve los
      anuncios.
   3. Alpha devuelve al usuario a /codigos y allí el pase se canjea
      por 1 código.

   Hay dos métodos:
   - Normal (sin parámetros): links de ALPHA_LINKS → 2 puntos.
   - Especial (?method=bonus): SOLO links de ALPHA_LINKS_BONUS →
     3 puntos, con un 40% de probabilidad de 4.

   Así el ciclo funciona aunque alpha quite el "Referer".
   ============================================================ */

import { NextResponse } from "next/server";
import { ALPHA_PASS_COOKIE, ALPHA_PASS_TTL_MS, createAlphaPass } from "@/lib/codes-server";
import { getAlphaLink, getBonusAlphaLink } from "@/lib/alpha-config";

export const dynamic = "force-dynamic";

function getIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

export async function GET(req: Request) {
  const method = new URL(req.url).searchParams.get("method");
  const bonus = method === "bonus";
  const alphaLink = bonus ? getBonusAlphaLink() : getAlphaLink();

  try {
    const token = await createAlphaPass(
      getIp(req),
      "b",
      "codigos",
      bonus ? "bonus" : "normal"
    );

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
    /* Si la base de datos falla, al menos se le manda a alpha. */
    return NextResponse.redirect(alphaLink, 302);
  }
}
