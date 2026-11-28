/* ============================================================
   API del flujo de descarga verificada.

   POST /api/download
     action=start    → abre (o reanuda) la sesión de verificación
     action=step     → avanza un paso (el servidor no permite saltos)
     action=finalize → genera el enlace de clic final (un solo uso)

   Importante: este endpoint NO suma descargas por sí solo.
   El punto del ranking se concede en /api/download/go, que es
   quien redirige al enlace oficial (alpharede, mediafire, ...).
   ============================================================ */

import { NextResponse } from "next/server";
import {
  RankError,
  advanceSession,
  finalizeSession,
  startOrResumeSession,
} from "@/lib/ranking-server";
import { RANKING_TOTAL_STEPS } from "@/lib/ranking-constants";

export const dynamic = "force-dynamic";

type DownloadActionBody = {
  action?: string;
  slug?: string;
  username?: string | null;
  accountId?: string | null;
  profilePhoto?: string | null;
  resumeSessionId?: string | null;
  resumeToken?: string | null;
  skip?: boolean;
  sessionId?: string;
  token?: string;
  nextStep?: number;
  link?: string;
};

function getIp(req: Request): string | null {
  const direct = req.headers.get("cf-connecting-ip");
  if (direct) return direct;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

export async function POST(req: Request) {
  let body: DownloadActionBody = {};
  try {
    body = (await req.json()) as DownloadActionBody;
  } catch {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const action = typeof body?.action === "string" ? body.action : "";

  try {
    if (action === "start") {
      const { session, resumed } = await startOrResumeSession({
        slug: body.slug ?? "",
        username: body.username ?? null,
        accountId: body.accountId ?? null,
        profilePhoto: body.profilePhoto ?? null,
        ip: getIp(req),
        resumeSessionId: body.resumeSessionId ?? null,
        resumeToken: body.resumeToken ?? null,
        skip: Boolean(body.skip),
      });

      const goUrl =
        session.status === "ready" && session.go_token
          ? `/api/download/go?sid=${encodeURIComponent(session.id)}&t=${encodeURIComponent(
              session.go_token
            )}&link=1`
          : null;

      return NextResponse.json({
        sessionId: session.id,
        token: session.token,
        step: session.step,
        status: session.status,
        resumed,
        goUrl,
        totalSteps: RANKING_TOTAL_STEPS,
      });
    }

    if (action === "step") {
      const session = await advanceSession({
        sessionId: String(body.sessionId || ""),
        token: String(body.token || ""),
        nextStep: Number(body.nextStep),
      });

      return NextResponse.json({ step: session.step, totalSteps: RANKING_TOTAL_STEPS });
    }

    if (action === "finalize") {
      const { session, goToken } = await finalizeSession({
        sessionId: String(body.sessionId || ""),
        token: String(body.token || ""),
      });

      const link = body.link === "2" ? "2" : "1";
      const goUrl = `/api/download/go?sid=${encodeURIComponent(
        session.id
      )}&t=${encodeURIComponent(goToken)}&link=${link}`;

      return NextResponse.json({ goUrl });
    }

    return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
  } catch (error) {
    if (error instanceof RankError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "No se pudo verificar la descarga." },
      { status: 500 }
    );
  }
}
