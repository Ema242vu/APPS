/* ============================================================
   POST /api/missions/admin/deliver

   Marca una recompensa de misión como entregada o pendiente.
   ============================================================ */

import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/referrals/admin-request";
import { setMissionRewardDelivered } from "@/lib/missions-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const auth = await requireAdminRequest(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let body: { username?: string; delivered?: boolean } = {};
    try {
      const parsed = (await request.json()) as unknown;
      body =
        parsed && typeof parsed === "object"
          ? (parsed as { username?: string; delivered?: boolean })
          : {};
    } catch {
      body = {};
    }

    const result = await setMissionRewardDelivered(
      body.username ?? "",
      body.delivered === undefined ? true : Boolean(body.delivered)
    );

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    try {
      console.error("[missions-admin-deliver]", String(error));
    } catch {}
    return NextResponse.json(
      { error: "Error al actualizar la recompensa." },
      { status: 500 }
    );
  }
}
