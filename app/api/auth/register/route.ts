import { NextResponse } from "next/server";
import {
  AuthError,
  registerUser,
  setAuthCookie,
} from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { username?: unknown; password?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  try {
    const result = await registerUser({
      username: body.username,
      password: body.password,
    });
    await setAuthCookie(result.token, result.expiresAt);

    return NextResponse.json({
      ok: true,
      account: result.account,
      migrated: result.migrated,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    try {
      console.error("[auth-register]", String(error));
    } catch {}
    return NextResponse.json(
      { error: "No se pudo crear la cuenta." },
      { status: 500 }
    );
  }
}
