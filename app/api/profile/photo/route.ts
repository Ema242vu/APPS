/* ============================================================
   POST /api/profile/photo

   Guarda la foto de perfil pública de la cuenta con sesión
   iniciada. El nombre se toma de la cookie httpOnly, nunca del
   cuerpo de la petición.
   ============================================================ */

import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { ProfileError, savePublicProfilePhoto } from "@/lib/profile-server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { profilePhoto?: unknown } = {};

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "Inicia sesión para publicar tu foto." },
        { status: 401 }
      );
    }

    const result = await savePublicProfilePhoto({
      username: session.username,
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
