/* ============================================================
   Candado de códigos gratis (ruleta y /codigos).

   El problema:
   al recargar la página o al navegar dentro del sitio, el
   `document.referrer` sigue siendo el link de alpha. Como el
   servidor usaba el referer como prueba de que el usuario había
   visto los anuncios, cada recarga regalaba un código nuevo.

   La solución:
   cuando se entrega un código se guarda una cookie httpOnly con
   la hora límite. La vía "referer" (llegada directa desde alpha)
   queda bloqueada durante ese tiempo; la única forma de conseguir
   otro código es volver a ver los anuncios con nuestro botón
   (/api/codes/go o /api/roulette/go), que crea un pase nuevo de
   un solo uso.
   ============================================================ */

import { NextResponse } from "next/server";
import {
  ALPHA_FREE_COOKIE,
  ALPHA_FREE_COOLDOWN_MS,
  ALPHA_PASS_COOKIE,
} from "@/lib/codes-server";

/** ¿Este navegador tiene bloqueada la vía "referer"? */
export function isFreeWindowBlocked(cookieValue: string | undefined): boolean {
  const until = Number(cookieValue ?? "0");
  return Number.isFinite(until) && until > Date.now();
}

/**
 * Cierra la vía "referer" para este navegador y borra el pase de
 * alpha de un solo uso (ya se ha gastado).
 */
export function lockFreeWindow(res: NextResponse): void {
  const until = Date.now() + ALPHA_FREE_COOLDOWN_MS;

  res.cookies.set(ALPHA_FREE_COOKIE, String(until), {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: Math.floor(ALPHA_FREE_COOLDOWN_MS / 1000),
  });

  /* El pase ya se consumió: no debe volver a servir. */
  res.cookies.delete(ALPHA_PASS_COOKIE);
}
