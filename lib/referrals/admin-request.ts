/* ============================================================
   Comprobación de sesión de administrador para Route Handlers.
   ============================================================ */

import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_TOKEN_COOKIE,
  getAdminSecret,
  verifyAdminToken,
} from "@/lib/referrals/admin-token";

export type AdminCheck =
  | { ok: true }
  | { ok: false; status: number; error: string };

export async function requireAdminRequest(request: Request): Promise<AdminCheck> {
  const cookieStore = await cookies();
  const token =
    cookieStore.get(ADMIN_TOKEN_COOKIE)?.value ??
    request.headers.get("x-admin-token");
  const sessionId = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

  let secret: string;
  try {
    secret = getAdminSecret();
  } catch {
    return {
      ok: false,
      status: 503,
      error: "Falta configurar ADMIN_SECRET_KEY en las variables de entorno.",
    };
  }

  if (!token || !sessionId) {
    return { ok: false, status: 401, error: "No has iniciado sesión." };
  }

  const payload = await verifyAdminToken(token, secret);
  if (!payload || payload.sid !== sessionId) {
    return { ok: false, status: 401, error: "Sesión expirada. Vuelve a entrar." };
  }

  return { ok: true };
}
