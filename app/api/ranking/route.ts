import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { env }: any = await getCloudflareContext();
    const { results } = await env.DB.prepare("SELECT username, profile_photo, downloads, updated_at FROM accounts ORDER BY downloads DESC LIMIT 50").all();
    return NextResponse.json(results);
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}
