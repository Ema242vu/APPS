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
  ALPHA_PASS_COOKIE,
  CodeError,
  consumeAlphaPass,
  createAlphaPass,
} from "@/lib/codes-server";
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
    let ok = await consumeAlphaPass(cookieToken, ip);

    /* 2) Respaldo: llegada directa por referer de alpha. */
    if (!ok && isAlphaReferer(body.ref)) {
      const token = await createAlphaPass(ip, "r");
      ok = await consumeAlphaPass(token, ip);
    }

    if (!ok) {
      return NextResponse.json(
        {
          error:
            "Necesitas ver los anuncios de alpha para conseguir un código de giro.",
        },
        { status: 403 }
      );
    }

    const ticket = await createSpinTicket({
      username: body.username ?? "",
      accountId: body.accountId ?? null,
      profilePhoto: body.profilePhoto ?? null,
      ip,
    });

    return NextResponse.json({ code: ticket.code, points: ticket.points });
  } catch (error) {
    if (error instanceof RouletteError || error instanceof CodeError) {
      const status = error instanceof RouletteError ? error.status : error.status;
      return NextResponse.json({ error: error.message }, { status });
    }
    return NextResponse.json({ error: "No se pudo crear el código." }, { status: 500 });
  }
}
