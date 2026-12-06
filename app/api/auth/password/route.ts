import { NextResponse } from "next/server";
import {
  AuthError,
  changePassword,
  getSessionUser,
  setAuthCookie,
} from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { currentPassword?: unknown; newPassword?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "Inicia sesión para cambiar la contraseña.", code: "NO_SESSION" },
        { status: 401 }
      );
    }

    const result = await changePassword({
      username: session.username,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });
    await setAuthCookie(result.token, result.expiresAt);

    return NextResponse.json({ ok: true, account: result.account });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "No se pudo cambiar la contraseña." },
      { status: 500 }
    );
  }
}
