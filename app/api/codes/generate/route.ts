/* ============================================================
   POST /api/codes/generate

   Genera 1 código por visita y suma 2 puntos al ranking de la
   cuenta.

   La página /codigos NO tiene los 4 pasos de verificación:
   el usuario llega viendo los anuncios de alpha (el enlace de
   alpha apunta a esa subpágina) y desde ahí se le reenvía a
   alpha para el siguiente código.

   Para poder generar un código hace falta un "pase de alpha":
   un token de un solo uso que se crea cuando la visita llega
   desde el link de alpha y se consume al generar el código.
   ============================================================ */

import { NextResponse } from "next/server";
import {
  CodeError,
  consumeAlphaPass,
  createAlphaPass,
  generateCode,
} from "@/lib/codes-server";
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
 * GET /api/codes/generate?ref=<referer>
 * Crea el pase de alpha cuando la visita viene del link de alpha.
 */
export async function GET(req: Request) {
  const alphaLink = getAlphaLink();

  try {
    const url = new URL(req.url);
    const referer = url.searchParams.get("ref") || req.headers.get("referer");

    if (!isAlphaReferer(referer)) {
      return NextResponse.json(
        {
          error:
            "Entra desde el link oficial de alpha para generar tu código.",
          alphaLink,
        },
        { status: 403 }
      );
    }

    const token = await createAlphaPass(getIp(req));
    return NextResponse.json({ token, alphaLink });
  } catch (error) {
    if (error instanceof CodeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "No se pudo verificar la visita.", alphaLink },
      { status: 500 }
    );
  }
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
    pass?: string;
  } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const ip = getIp(req);
    const ok = await consumeAlphaPass(body.pass ?? null, ip);
    if (!ok) {
      return NextResponse.json(
        {
          error:
            "Este código ya se generó o la visita no vino desde alpha. Entra de nuevo por el link oficial.",
          alphaLink: getAlphaLink(),
        },
        { status: 403 }
      );
    }

    const result = await generateCode({
      username: body.username ?? "",
      accountId: body.accountId ?? null,
      profilePhoto: body.profilePhoto ?? null,
      ip,
    });

    return NextResponse.json({
      code: result.code,
      points: result.points,
      expiresAt: result.expiresAt,
    });
  } catch (error) {
    if (error instanceof CodeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "No se pudo generar el código." }, { status: 500 });
  }
}
