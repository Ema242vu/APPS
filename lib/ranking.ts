/* ============================================================
   Ranking de descargas (cliente).

   IMPORTANTE: el contador real del ranking lo decide el servidor
   (ver /api/download/go). Aquí sólo se guarda una copia local para
   poder mostrarla si la API no responde.
   ============================================================ */

export type RankingEntry = {
  username: string;
  profilePhoto?: string;
  downloads: number;
  updatedAt: string;
};

type RankingRow = {
  username?: string;
  profile_photo?: string | null;
  downloads?: number;
  updated_at?: string;
};

const STORAGE_KEY = "persons_download_ranking_v1";

/** Copia local del contador (no influye en el ranking global). */
export function recordLocalDownload(username: string, profilePhoto?: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const map: Record<string, RankingEntry> = raw ? JSON.parse(raw) : {};
    const now = new Date().toISOString();
    const prev = map[username];
    map[username] = {
      username,
      profilePhoto,
      downloads: (prev?.downloads || 0) + 1,
      updatedAt: now,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export async function getRanking(): Promise<RankingEntry[]> {
  try {
    const res = await fetch("/api/ranking", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map((row: RankingRow) => ({
          username: row.username ?? "",
          profilePhoto: row.profile_photo ?? undefined,
          downloads: row.downloads ?? 0,
          updatedAt: row.updated_at ?? new Date().toISOString(),
        }));
      }
    }
  } catch {}
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const map: Record<string, RankingEntry> = JSON.parse(raw);
    return Object.values(map).sort((a, b) => b.downloads - a.downloads);
  } catch {
    return [];
  }
}

/** Descargas verificadas (las que cuentan de verdad) de un usuario. */
export async function getVerifiedDownloads(username: string): Promise<number> {
  try {
    const res = await fetch(`/api/ranking?user=${encodeURIComponent(username)}`, {
      cache: "no-store",
    });
    if (!res.ok) return 0;
    const data = await res.json();
    return typeof data?.downloads === "number" ? data.downloads : 0;
  } catch {
    return 0;
  }
}

export function resetRanking(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
