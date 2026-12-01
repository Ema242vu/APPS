/* ============================================================
   POST /api/roulette/code

   Crea el código para un giro. Usa el mismo sistema que /codigos:
   hace falta un "pase de alpha" (token de un solo uso en la cookie
   `persons_alpha_pass`) que se crea al pulsar nuestro botón
   (/api/roulette/go) y se consume aquí.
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
} from "@/lib/codes-server";
import { isFreeWindowBlocked, lockFreeWindow } from "@/lib/alpha-guard";
import {
  RouletteError,
  createSpinTicket,
  ensureRouletteSchema,
} from "@/lib/roulette-server";
import { isAlphaReferer } from "@/lib/alpha-config";

export const dynamic = "force-dynamic";

function getIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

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

  try {
    await ensureRouletteSchema();

    /* 1) Pase de alpha guardado en la cookie (botón → alpha → aquí). */
    const store = await cookies();
    const cookieToken = store.get(ALPHA_PASS_COOKIE)?.value ?? null;
    const pass = await consumeAlphaPass(cookieToken, ip);
    let ok = pass.ok;
    let reason = pass.reason;

    /* 2) Respaldo: llegada directa por referer de alpha.
          Sólo si este navegador no acaba de recibir un código
          (si no, recargar la página daría códigos gratis) y si no
          hay un pase pendiente (si volvió antes de tiempo del anuncio
          no se puede saltar el control con el referer). */
    const refererBlocked = isFreeWindowBlocked(store.get(ALPHA_FREE_COOKIE)?.value);
    const canTryReferer = !cookieToken && !refererBlocked && isAlphaReferer(body.ref);

    if (!ok && canTryReferer) {
      const token = await createAlphaPass(ip, "r");
      const refererPass = await consumeAlphaPass(token, ip);
      ok = refererPass.ok;
      reason = refererPass.reason;
    }

    if (!ok) {
      const error =
        reason === "too_fast"
          ? `Has vuelto de alpha demasiado rápido. Tienes que ver el anuncio al menos ${Math.round(
              ALPHA_MIN_DWELL_MS / 1000
            )} segundos. Pulsa el botón otra vez y espera.`
          : "Necesitas ver los anuncios de alpha para conseguir un código de giro.";

      return NextResponse.json({ error, reason: reason ?? "invalid" }, { status: 403 });
    }

    const ticket = await createSpinTicket({
      username: body.username ?? "",
      accountId: body.accountId ?? null,
      profilePhoto: body.profilePhoto ?? null,
      ip,
    });

    const res = NextResponse.json({ code: ticket.code, points: ticket.points });

    /* Código entregado → se cierra la vía referer y se gasta el pase. */
    lockFreeWindow(res);

    return res;
  } catch (error) {
    if (error instanceof RouletteError || error instanceof CodeError) {
      const status = error instanceof RouletteError ? error.status : error.status;
      return NextResponse.json({ error: error.message }, { status });
    }
    return NextResponse.json({ error: "No se pudo crear el código." }, { status: 500 });
  }
}
