import { supabase } from "./supabase/client";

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
      map[username] = {
        username,
        profilePhoto,
        downloads: (prev?.downloads || 0) + 1,
        updatedAt: now,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch {}
  }
  try {
    const { data: existing } = await supabase
      .from("accounts")
      .select("downloads")
      .eq("username", username)
      .maybeSingle();
    if (existing) {
      await supabase
        .from("accounts")
        .update({ downloads: existing.downloads + 1, profile_photo: profilePhoto ?? null })
        .eq("username", username);
    } else {
      await supabase
        .from("accounts")
        .insert({ username, profile_photo: profilePhoto ?? null, downloads: 1 });
    }
  } catch {}
}

export async function getRanking(): Promise<RankingEntry[]> {
  try {
    const { data, error } = await supabase
      .from("accounts")
      .select("username, profile_photo, downloads, updated_at")
      .order("downloads", { ascending: false })
      .limit(50);
    if (!error && data) {
      return data.map((row: any) => ({
        username: row.username,
        profilePhoto: row.profile_photo ?? undefined,
        downloads: row.downloads ?? 0,
        updatedAt: row.updated_at ?? new Date().toISOString(),
      }));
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

export function resetRanking(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
