import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";
export async function POST(req: Request) {
  try {
    const { username, profilePhoto } = await req.json();
    if (!username) return NextResponse.json({ error: "username requerido" }, { status: 400 });
    const { env }: any = await getCloudflareContext();
    await env.DB.prepare("INSERT INTO accounts (username, profile_photo, downloads, updated_at) VALUES (?, ?, 1, datetime('now')) ON CONFLICT(username) DO UPDATE SET downloads = downloads + 1, profile_photo = excluded.profile_photo, updated_at = datetime('now')").bind(username, profilePhoto ?? null).run();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
