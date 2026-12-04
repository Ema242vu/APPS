/* ============================================================
   POST /api/profile/photo

   Guarda la foto de perfil pública de una cuenta en D1. Después
   aparece en el ranking y en /perfil/[username] para cualquiera.

   La foto llega ya comprimida desde el navegador (320×320 JPEG),
   así que el cuerpo es pequeño. No se aceptan SVG ni URLs externas.
   ============================================================ */

import { NextResponse } from "next/server";
import { ProfileError, savePublicProfilePhoto } from "@/lib/profile-server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { username?: unknown; profilePhoto?: unknown } = {};

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const result = await savePublicProfilePhoto({
      username: body.username,
      profilePhoto: body.profilePhoto,
    });

    return NextResponse.json({
      ok: true,
      username: result.username,
    });
  } catch (error) {
    if (error instanceof ProfileError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    try {
      console.error("[profile-photo]", String(error));
    } catch {}

    return NextResponse.json(
      { error: "No se pudo guardar la foto." },
      { status: 500 }
    );
  }
}
