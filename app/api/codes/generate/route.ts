/* ============================================================
   POST /api/codes/generate

   Genera 1 código y suma 2 puntos al ranking de la cuenta.

   La página /codigos NO tiene los 4 pasos de verificación:
   el usuario llega viendo los anuncios de alpha (el enlace de
   alpha apunta a esa subpágina) y desde ahí se le reenvía a
   alpha para el siguiente código.

   Para poder generar un código hace falta un "pase de alpha":
   un token de un solo uso que se crea al pulsar nuestro botón
   (/api/codes/go) y se consume al generar el código.
   ============================================================ */

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ALPHA_FREE_COOKIE,
  ALPHA_MIN_DWELL_MS,
  ALPHA_PASS_COOKIE,
  CodeError,
  consumeAlphaPass,
  createAlphaPass,
  generateCode,
  hasRecentRefererPass,
} from "@/lib/codes-server";
import { isFreeWindowBlocked, lockFreeWindow } from "@/lib/alpha-guard";
import { getAlphaLink, isAlphaReferer } from "@/lib/alpha-config";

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
 * Canjea el pase de alpha por un código + 2 puntos de ranking.
 */
export async function POST(req: Request) {
  let body: {
    username?: string;
    accountId?: string;
    profilePhoto?: string;
    ref?: string;
  } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const ip = getIp(req);
  const alphaLink = getAlphaLink();

  try {
    /* 1) Pase guardado en la cookie (nuestro botón → alpha → vuelta). */
    const store = await cookies();
    const cookieToken = store.get(ALPHA_PASS_COOKIE)?.value ?? null;
    const pass = await consumeAlphaPass(cookieToken, ip);
    let ok = pass.ok;
    let reason = pass.reason;

    /* 2) Respaldo: si el usuario llegó directamente desde alpha
          (referer) y no pasó por nuestro botón.
          Bloqueado si este navegador ya tiene un código reciente:
          así recargar la página no regala códigos extra. */
    const refererBlocked = isFreeWindowBlocked(store.get(ALPHA_FREE_COOKIE)?.value);
    const canTryReferer = !cookieToken && !refererBlocked && isAlphaReferer(body.ref);

    if (!ok && canTryReferer) {
      const recent = await hasRecentRefererPass(ip, 60 * 1000);
      if (!recent) {
        const token = await createAlphaPass(ip, "r");
        const refererPass = await consumeAlphaPass(token, ip);
        ok = refererPass.ok;
        reason = refererPass.reason;
      }
    }

    if (!ok) {
      const error =
        reason === "too_fast"
          ? `Has vuelto de alpha demasiado rápido. Tienes que ver el anuncio al menos ${Math.round(
              ALPHA_MIN_DWELL_MS / 1000
            )} segundos. Pulsa el botón otra vez y espera.`
          : "Necesitas ver los anuncios de alpha para generar el código. Pulsa el botón para volver a entrar.";

      return NextResponse.json(
        { error, alphaLink, reason: reason ?? "invalid" },
        { status: 403 }
      );
    }

    const result = await generateCode({
      username: body.username ?? "",
      accountId: body.accountId ?? null,
      profilePhoto: body.profilePhoto ?? null,
      ip,
    });

    const res = NextResponse.json({
      code: result.code,
      points: result.points,
      expiresAt: result.expiresAt,
    });

    /* Código entregado → se cierra la vía referer y se gasta el pase. */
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
