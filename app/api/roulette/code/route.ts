/* ============================================================
   POST /api/roulette/code

   Crea el código para un giro usando el pase de alpha. La cuenta
   se toma de la sesión segura del servidor.
   ============================================================ */

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import {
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
  const ip = getIp(req);

  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "Inicia sesión para conseguir un código de giro." },
        { status: 401 }
      );
    }

    await ensureRouletteSchema();

    const store = await cookies();
    const cookieToken = store.get(ALPHA_PASS_COOKIE)?.value ?? null;
    const pass = await consumeAlphaPass(cookieToken, ip);

    if (!pass.ok) {
      const error =
        pass.reason === "too_fast"
          ? "Todavía no completaste el tiempo de los anuncios. El tiempo se va sumando entre visitas."
          : "Necesitas ver los anuncios de alpha para conseguir un código de giro.";

      return NextResponse.json({ error, reason: pass.reason ?? "invalid" }, { status: 403 });
    }

    const ticket = await createSpinTicket({
      username: session.username,
      accountId: session.id,
      profilePhoto: session.profilePhoto ?? null,
      ip,
    });

    const res = NextResponse.json({ code: ticket.code, points: ticket.points });
    lockFreeWindow(res);

    return res;
  } catch (error) {
    if (error instanceof RouletteError || error instanceof CodeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "No se pudo crear el código." }, { status: 500 });
  }
}
