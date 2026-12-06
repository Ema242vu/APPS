/* ============================================================
   GET /api/roulette/state

   Estado privado de la cuenta con sesión iniciada. Ya no acepta
   ?user=..., para que nadie pueda consultar el panel de otro.
   ============================================================ */

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import {
  RouletteError,
  ensureRouletteSchema,
  getAvailableCode,
  getPrizes,
  getSpinCount,
} from "@/lib/roulette-server";
import { ROULETTE_GIFT_EVERY } from "@/lib/roulette-constants";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "Inicia sesión para ver tu ruleta." },
        { status: 401 }
      );
    }

    await ensureRouletteSchema();

    const spins = await getSpinCount(session.username);
    const code = await getAvailableCode(session.username);
    const prizes = await getPrizes(session.username);

    return NextResponse.json(
      {
        spins,
        nextGiftIn: ROULETTE_GIFT_EVERY - (spins % ROULETTE_GIFT_EVERY),
        code,
        prizes,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof RouletteError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { spins: 0, nextGiftIn: ROULETTE_GIFT_EVERY, code: null, prizes: [] },
      { status: 200 }
    );
  }
}
