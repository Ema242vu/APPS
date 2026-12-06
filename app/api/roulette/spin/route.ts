/* ============================================================
   POST /api/roulette/spin

   Gira la ruleta con un código. La cuenta se toma de la sesión
   segura del servidor, no del cuerpo de la petición.
   ============================================================ */

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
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
  let body: { code?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "Inicia sesión para girar la ruleta." },
        { status: 401 }
      );
    }

    const result = await spinRoulette({
      code: body.code ?? "",
      username: session.username,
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
