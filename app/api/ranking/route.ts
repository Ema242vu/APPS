import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { env } = await getCloudflareContext();
    const user = new URL(req.url).searchParams.get("user");
    const db = env.DB;
    if (!db) return NextResponse.json([], { status: 200 });

    /* Descargas verificadas de un usuario concreto. */
    if (user) {
      const row = await db
        .prepare(
          "SELECT username, profile_photo, downloads, updated_at FROM accounts WHERE username = ?"
        )
        .bind(user)
        .first();
      return NextResponse.json(row ?? { username: user, downloads: 0 });
    }

    const { results } = await db
      .prepare(
        "SELECT username, profile_photo, downloads, updated_at FROM accounts ORDER BY downloads DESC LIMIT 50"
      )
      .all();
    return NextResponse.json(results);
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}
