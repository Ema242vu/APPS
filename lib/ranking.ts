export type RankingEntry = {
  username: string;
  profilePhoto?: string;
  downloads: number;
  updatedAt: string;
};
const STORAGE_KEY = "persons_download_ranking_v1";
export async function recordDownload(username: string, profilePhoto?: string): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const map: Record<string, RankingEntry> = raw ? JSON.parse(raw) : {};
      const now = new Date().toISOString();
      const prev = map[username];
      map[username] = { username, profilePhoto, downloads: (prev?.downloads || 0) + 1, updatedAt: now };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch {}
  }
  try {
    await fetch("/api/download", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, profilePhoto }) });
  } catch {}
}
export async function getRanking(): Promise<RankingEntry[]> {
  try {
    const res = await fetch("/api/ranking", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map((row: any) => ({ username: row.username, profilePhoto: row.profile_photo ?? undefined, downloads: row.downloads ?? 0, updatedAt: row.updated_at ?? new Date().toISOString() }));
      }
    }
  } catch {}
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const map: Record<string, RankingEntry> = JSON.parse(raw);
    return Object.values(map).sort((a, b) => b.downloads - a.downloads);
  } catch { return []; }
}
export function resetRanking(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
