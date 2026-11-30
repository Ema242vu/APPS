/* ============================================================
   POST /api/roulette/spin

   Gira la ruleta. Requiere un código (el que se consigue después de
   ver los anuncios de alpha). 1 código = 1 giro.

   El premio lo decide el servidor; el cliente sólo dibuja la
   animación hasta el sector awarded.
   ============================================================ */

import { NextResponse } from "next/server";
import { RouletteError, spinRoulette } from "@/lib/roulette-server";

export const dynamic = "force-dynamic";

function getIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

export async function POST(req: Request) {
  let body: { code?: string; username?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const result = await spinRoulette({
      code: body.code ?? "",
      username: body.username ?? "",
      ip: getIp(req),
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RouletteError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "No se pudo girar la ruleta." }, { status: 500 });
  }
}
