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
  ALPHA_MIN_DWELL_MS,
  ALPHA_PASS_COOKIE,
  CodeError,
  consumeAlphaPass,
} from "@/lib/codes-server";
import { lockFreeWindow } from "@/lib/alpha-guard";
import {
  RouletteError,
  createSpinTicket,
  ensureRouletteSchema,
} from "@/lib/roulette-server";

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
  } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const ip = getIp(req);

  try {
    await ensureRouletteSchema();

    /* 1) Pase de alpha guardado en la cookie (botón → alpha → aquí).
          Sólo vale si el usuario ha estado en alpha al menos
          ALPHA_MIN_DWELL_MS (los 6 pasos del anuncio). */
    const store = await cookies();
    const cookieToken = store.get(ALPHA_PASS_COOKIE)?.value ?? null;
    const pass = await consumeAlphaPass(cookieToken, ip);

    if (!pass.ok) {
      const error =
        pass.reason === "too_fast"
          ? `Has vuelto de alpha demasiado rápido. Tienes que ver el anuncio al menos ${Math.round(
              ALPHA_MIN_DWELL_MS / 1000
            )} segundos. Pulsa el botón otra vez y espera.`
          : "Necesitas ver los anuncios de alpha para conseguir un código de giro.";

      return NextResponse.json({ error, reason: pass.reason ?? "invalid" }, { status: 403 });
    }

    /* El código del giro se genera sin puntos: los puntos se suman
       cuando el usuario escribe el código y gira la ruleta. */
    const ticket = await createSpinTicket({
      username: body.username ?? "",
      accountId: body.accountId ?? null,
      profilePhoto: body.profilePhoto ?? null,
      ip,
    });

    const res = NextResponse.json({ code: ticket.code, points: ticket.points });

    /* Código entregado → se gasta el pase. */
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
