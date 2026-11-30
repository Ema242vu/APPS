/* ============================================================
   GET /api/roulette/state?user=<usuario>

   Devuelve:
   - spins: giros totales de la cuenta
   - nextGiftIn: giros que faltan para el regalo garantizado
   - code: código válido disponible para girar (si hay)
   - prizes: premios entregados
   ============================================================ */

import { NextResponse } from "next/server";
import {
  RouletteError,
  ensureRouletteSchema,
  getAvailableCode,
  getPrizes,
  getSpinCount,
} from "@/lib/roulette-server";
import { ROULETTE_GIFT_EVERY } from "@/lib/roulette-constants";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = new URL(req.url).searchParams.get("user") || "";

  try {
    await ensureRouletteSchema();

    const spins = await getSpinCount(user);
    const code = await getAvailableCode(user);
    const prizes = await getPrizes(user);

    return NextResponse.json({
      spins,
      nextGiftIn: ROULETTE_GIFT_EVERY - (spins % ROULETTE_GIFT_EVERY),
      code,
      prizes,
    });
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
