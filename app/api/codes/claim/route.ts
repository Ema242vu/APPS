/* ============================================================
   POST /api/codes/claim

   Canjea un código escrito A MANO y suma sus puntos al ranking.

   Los códigos de /codigos se generan sin puntos: el usuario tiene
   que copiar el código y escribirlo aquí (en el ranking) para
   que le sumen. Cada código se puede cobrar una sola vez.
   ============================================================ */

import { NextResponse } from "next/server";
import { CodeError, claimCodePoints } from "@/lib/codes-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: {
    code?: string;
    username?: string;
    profilePhoto?: string;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const result = await claimCodePoints({
      code: body.code ?? "",
      username: body.username ?? "",
      profilePhoto: body.profilePhoto ?? null,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    if (error instanceof CodeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    /* Se registra como texto: si se pasa el objeto, algunos entornos
       de desarrollo fallan al pintarlo y la respuesta se queda vacía. */
    try {
      console.error("[codes-claim]", String(error));
    } catch {}
    return NextResponse.json(
      { error: "No se pudo canjear el código." },
      { status: 500 }
    );
  }
}
