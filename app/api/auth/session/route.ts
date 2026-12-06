import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const account = await getSessionUser();
    if (!account) {
      return NextResponse.json(
        { error: "Sesión no iniciada." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { ok: true, account },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "No se pudo comprobar la sesión." },
      { status: 503 }
    );
  }
}
