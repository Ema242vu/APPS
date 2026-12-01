/* ============================================================
   POST /api/codes/generate

   Genera 1 código (SIN puntos: los puntos se suman cuando el
   usuario escribe el código a mano en el ranking).

   Para poder generar un código hace falta un "pase de alpha":
   un token de un solo uso que se crea al pulsar nuestro botón
   (/api/codes/go) y se consume al generar el código.

   El pase sólo vale si el usuario ha estado en alpha al menos
   ALPHA_MIN_DWELL_MS (los 6 pasos del anuncio): si vuelve antes,
   el pase se quema y no recibe ningún código.
   ============================================================ */

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ALPHA_MIN_DWELL_MS,
  ALPHA_PASS_COOKIE,
  CODE_POINTS,
  CodeError,
  consumeAlphaPass,
  generateCode,
} from "@/lib/codes-server";
import { lockFreeWindow } from "@/lib/alpha-guard";
import { getAlphaLink } from "@/lib/alpha-config";

export const dynamic = "force-dynamic";

function getIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

/**
 * POST /api/codes/generate
 * Canjea el pase de alpha por un código (los puntos se cobran
 * después escribiendo el código en /ranking).
 */
export async function POST(req: Request) {
  let body: {
    username?: string;
    accountId?: string;
    profilePhoto?: string;
  } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const ip = getIp(req);
  const alphaLink = getAlphaLink();

  try {
    /* Pase de alpha de la cookie (nuestro botón → alpha → vuelta). */
    const store = await cookies();
    const cookieToken = store.get(ALPHA_PASS_COOKIE)?.value ?? null;
    const pass = await consumeAlphaPass(cookieToken, ip);

    if (!pass.ok) {
      const error =
        pass.reason === "too_fast"
          ? `Has vuelto de alpha demasiado rápido. Tienes que ver el anuncio al menos ${Math.round(
              ALPHA_MIN_DWELL_MS / 1000
            )} segundos. Pulsa el botón otra vez y espera.`
          : "Necesitas ver los anuncios de alpha para generar el código. Pulsa el botón para volver a entrar.";

      return NextResponse.json(
        { error, alphaLink, reason: pass.reason ?? "invalid" },
        { status: 403 }
      );
    }

    /* El código se genera SIN puntos: los puntos se suman cuando el
       usuario escribe el código a mano en el ranking. */
    const result = await generateCode(
      {
        username: body.username ?? "",
        accountId: body.accountId ?? null,
        profilePhoto: body.profilePhoto ?? null,
        ip,
      },
      { rankingPoints: 0 }
    );

    const res = NextResponse.json({
      code: result.code,
      points: CODE_POINTS,
      expiresAt: result.expiresAt,
    });

    /* Código entregado → se gasta el pase. */
    lockFreeWindow(res);

    return res;
  } catch (error) {
    if (error instanceof CodeError) {
      return NextResponse.json({ error: error.message, alphaLink }, { status: error.status });
    }
    return NextResponse.json(
      { error: "No se pudo generar el código.", alphaLink },
      { status: 500 }
    );
  }
}
