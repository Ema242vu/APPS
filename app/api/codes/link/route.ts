/* ============================================================
   GET /api/codes/link

   Devuelve el link de alpha configurado (ALPHA_LINK) para que el
   cliente pueda mandar al usuario a ver los anuncios.
   ============================================================ */

import { NextResponse } from "next/server";
import { getAlphaLink } from "@/lib/alpha-config";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ alphaLink: getAlphaLink() });
}
