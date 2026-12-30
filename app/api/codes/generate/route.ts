/* ============================================================
   POST /api/codes/generate

   Genera 1 código (SIN puntos: los puntos se suman cuando el
   usuario escribe el código a mano en el ranking). El premio queda
   guardado en el código:

   - Pase normal → 2 puntos.
   - Pase especial (?method=bonus en /api/codes/go) → 3 puntos,
     con un 40% de probabilidad de 4.

   Para poder generar un código hace falta un "pase de alpha":
   un token de un solo uso que se crea al pulsar nuestro botón
   (/api/codes/go) y se consume al generar el código.

   El pase sólo vale si el usuario ha estado en alpha al menos
   ALPHA_MIN_DWELL_MS (39 segundos): si vuelve antes, el pase se
   quema y no recibe ningún código.

   Los links de alpha son los mismos que usa la ruleta: si el pase es
   de la ruleta (token con kind "r"), se devuelve al usuario a /ruleta
   SIN gastarlo, para que reciba allí su código de giro.
   ============================================================ */

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import {
  ALPHA_FREE_COOKIE,
  ALPHA_PASS_COOKIE,
  CodeError,
  consumeAlphaPass,
  createAlphaPass,
  formatDuration,
  generateCode,
  hasRecentRefererPass,
  rollCodeReward,
} from "@/lib/codes-server";
import type { AlphaPassCampaign } from "@/lib/codes-server";
import { isFreeWindowBlocked, lockFreeWindow } from "@/lib/alpha-guard";
import { getAlphaLink, isAllowedAlphaReferer } from "@/lib/alpha-config";

export const dynamic = "force-dynamic";

function getIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

/**
 * POST /api/codes/generate
 * Canjea el pase de alpha por un código (los puntos se cobran
 * después escribiendo el código en /ranking).
 */
export async function POST(req: Request) {
  let body: { ref?: string } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    /* Sin cuerpo seguimos: puede venir con el pase en la cookie. */
  }

  const ip = getIp(req);
  const alphaLink = getAlphaLink();

  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        {
          error: "Inicia sesión en Cuenta para generar códigos.",
          reason: "no_account",
        },
        { status: 401 }
      );
    }

    /* Pase de alpha de la cookie (nuestro botón → alpha → vuelta). */
    const store = await cookies();
    const cookieToken = store.get(ALPHA_PASS_COOKIE)?.value ?? null;

    /* Los links de alpha devuelven a /codigos. Si el pase es de la
       ruleta (el usuario pulsó "Ver anuncios" en la ruleta), no se
       gasta aquí: se le manda a /ruleta, donde se canjea por un
       código de giro. */
    const passKind = (cookieToken ?? "").split(":")[1];
    if (passKind === "r") {
      return NextResponse.json(
        { redirect: "/ruleta", reason: "roulette_pass" },
        { status: 409 }
      );
    }

    let pass = await consumeAlphaPass(cookieToken, ip);

    /* Respaldo para quien llega directamente desde uno de los links
       permitidos de alpha (sin pasar por nuestro botón). Solo cuenta
       el Referer de esos links y se mantiene el bloqueo anti-recarga:
       un código por navegador cada 15 minutos. */
    if (!pass.ok && !cookieToken) {
      const referer = typeof body.ref === "string" ? body.ref : req.headers.get("referer") || "";
      const refererBlocked = isFreeWindowBlocked(store.get(ALPHA_FREE_COOKIE)?.value);

      if (!refererBlocked && isAllowedAlphaReferer(referer)) {
        const recent = await hasRecentRefererPass(ip, 60 * 1000);
        if (!recent) {
          const token = await createAlphaPass(ip, "r", "codigos", "normal");
          pass = await consumeAlphaPass(token, ip);
        }
      }
    }

    if (!pass.ok) {
      const error =
        pass.reason === "too_fast"
          ? `Te falta ver los anuncios: te faltan ${formatDuration(
              pass.remainingMs ?? 0
            )}. Vuelve a verlos (el tiempo se va sumando) y en cuanto llegues te damos el código.`
          : "Necesitas venir desde uno de los links oficiales de alpha para generar el código. Pulsa el botón para volver a entrar.";

      return NextResponse.json(
        { error, alphaLink, reason: pass.reason ?? "invalid" },
        { status: 403 }
      );
    }

    /* El premio se decide aquí, después de validar el pase, y se
       guarda en el código. Los puntos se suman sólo al canjearlo. */
    const campaign: AlphaPassCampaign =
      pass.campaign === "bonus" ? "bonus" : "normal";
    const reward = rollCodeReward(campaign);

    const result = await generateCode(
      {
        username: session.username,
        accountId: session.id,
        profilePhoto: session.profilePhoto ?? null,
        ip,
      },
      { reward, purpose: "codigos" }
    );

    const res = NextResponse.json({
      code: result.code,
      points: result.points,
      campaign,
      expiresAt: result.expiresAt,
      from: pass.from ?? null,
    });

    /* Código entregado → se gasta el pase. */
    lockFreeWindow(res);

    return res;
  } catch (error) {
    if (error instanceof CodeError) {
      return NextResponse.json({ error: error.message, alphaLink }, { status: error.status });
    }
    return NextResponse.json(
      { error: "No se pudo generar el código.", alphaLink },
      { status: 500 }
    );
  }
}
