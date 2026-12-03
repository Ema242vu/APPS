/* ============================================================
   Ranking de puntos (cliente).

   IMPORTANTE: el contador real del ranking lo decide el servidor
   (tabla ranking_points). Los puntos sólo vienen del link de alpha
   del ranking (códigos + ruleta): las descargas de apps NO suman.
   Aquí sólo se guarda una copia local para poder mostrarla si la
   API no responde.
   ============================================================ */

export type RankingEntry = {
  username: string;
  profilePhoto?: string;
  /** Puntos totales (sólo por códigos de alpha). */
  downloads: number;
  /** Descargas verificadas (a día de hoy: 0, las apps no suman). */
  verifiedDownloads?: number;
  /** Puntos extra por códigos de alpha. */
  bonus?: number;
  updatedAt: string;
};

type RankingRow = {
  username?: string;
  profile_photo?: string | null;
  downloads?: number;
  verified_downloads?: number;
  verifiedDownloads?: number;
  bonus?: number;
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
          verifiedDownloads: row.verifiedDownloads ?? row.downloads ?? 0,
          bonus: row.bonus ?? 0,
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

/** Puntos del ranking de un usuario (sólo por códigos de alpha). */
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

/** Detalle del ranking de un usuario (puntos por códigos de alpha). */
export async function getUserRanking(
  username: string
): Promise<{ downloads: number; verifiedDownloads: number; bonus: number }> {
  try {
    const res = await fetch(`/api/ranking?user=${encodeURIComponent(username)}`, {
      cache: "no-store",
    });
    if (!res.ok) return { downloads: 0, verifiedDownloads: 0, bonus: 0 };
    const data = await res.json();
    return {
      downloads: Number(data?.downloads ?? 0),
      verifiedDownloads: Number(data?.verifiedDownloads ?? 0),
      bonus: Number(data?.bonus ?? 0),
    };
  } catch {
    return { downloads: 0, verifiedDownloads: 0, bonus: 0 };
  }
}

/** Un punto reclamado en el ranking (historial público). */
export type RankingPointEvent = {
  username: string;
  points: number;
  /** Origen de los puntos: hoy sólo los códigos de alpha. */
  source: "codigo";
  /** Hora exacta en milisegundos (UTC). */
  createdAt: number;
};

/** Historial público de puntos reclamados (los más recientes primero). */
export async function getPointEvents(limit = 50): Promise<RankingPointEvent[]> {
  try {
    const res = await fetch(`/api/ranking/events?limit=${limit}`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map((row) => ({
      username: String(row?.username ?? ""),
      points: Number(row?.points ?? 0),
      source: "codigo",
      createdAt: Number(row?.createdAt ?? 0),
    }));
  } catch {
    return [];
  }
}

export function resetRanking(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
