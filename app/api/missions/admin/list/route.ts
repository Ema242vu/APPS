/* ============================================================
   POST /api/missions/admin/list

   Panel de administración: rachas, recompensas y entregas.
   ============================================================ */

import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/referrals/admin-request";
import { listMissionAdmin } from "@/lib/missions-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const auth = await requireAdminRequest(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let body: { search?: string } = {};
    try {
      const parsed = (await request.json()) as unknown;
      body =
        parsed && typeof parsed === "object"
          ? (parsed as { search?: string })
          : {};
    } catch {
      body = {};
    }

    const data = await listMissionAdmin(
      typeof body.search === "string" ? body.search : ""
    );
    return NextResponse.json(data);
  } catch (error) {
    try {
      console.error("[missions-admin-list]", String(error));
    } catch {}
    return NextResponse.json(
      { error: "Error al obtener las recompensas de misiones." },
      { status: 500 }
    );
  }
}
