import type { MissionPublicSummary } from "@/lib/missions";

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
  /** Origen de los puntos: código suelto o misión diaria. */
  source: "codigo" | "mision";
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
      source: row?.source === "mision" ? "mision" : "codigo",
      createdAt: Number(row?.createdAt ?? 0),
    }));
  } catch {
    return [];
  }
}

/* ============================================================
   Perfil público de una cuenta
   ============================================================ */

/** Un código obtenido (generado) por una cuenta. */
export type ProfileCodeEvent = {
  createdAt: number;
  /** "codigos" = para el ranking; "ruleta" = para un giro. */
  purpose: "codigos" | "ruleta";
};

/** Perfil público: puntos, giros y códigos, todos con su hora. */
export type PublicProfile = {
  username: string;
  profilePhoto?: string;
  /** Puntos totales del ranking. */
  points: number;
  /** Canjes registrados en el historial nuevo. */
  pointClaims: number;
  firstPointAt: number | null;
  lastPointAt: number | null;
  pointEvents: { points: number; createdAt: number; source: "codigo" | "mision" }[];
  /** Racha de misiones diarias. */
  missions: MissionPublicSummary;
  /** Giros totales de la ruleta (histórico; la ruleta ya no está activa). */
  spins: number;
  firstSpinAt: number | null;
  lastSpinAt: number | null;
  spinEvents: { createdAt: number }[];
  /** Códigos generados con los anuncios de alpha. */
  codes: {
    total: number;
    ranking: number;
    roulette: number;
    firstAt: number | null;
    lastAt: number | null;
    events: ProfileCodeEvent[];
  };
};

export type PublicProfileResult = {
  profile: PublicProfile | null;
  /** 404 = no existe; 0 = fallo de red. */
  status: number;
};

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function toTimestamp(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Perfil público de una cuenta (puntos, giros y códigos con hora). */
export async function getPublicProfile(username: string): Promise<PublicProfileResult> {
  try {
    const res = await fetch(
      `/api/ranking/profile?username=${encodeURIComponent(username)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return { profile: null, status: res.status };

    const data = await res.json();
    if (!data || typeof data !== "object") return { profile: null, status: 500 };

    const rawPoints = Array.isArray(data.pointEvents) ? data.pointEvents : [];
    const rawSpins = Array.isArray(data.spinEvents) ? data.spinEvents : [];
    const rawCodes = Array.isArray(data.codes?.events) ? data.codes.events : [];

    return {
      status: 200,
      profile: {
        username: String(data.username ?? ""),
        profilePhoto:
          typeof data.profilePhoto === "string" && data.profilePhoto
            ? data.profilePhoto
            : undefined,
        points: toNumber(data.points),
        pointClaims: toNumber(data.pointClaims),
        firstPointAt: toTimestamp(data.firstPointAt),
        lastPointAt: toTimestamp(data.lastPointAt),
        pointEvents: rawPoints.map(
          (row: { points?: unknown; createdAt?: unknown; source?: unknown }) => ({
            points: toNumber(row?.points),
            createdAt: toNumber(row?.createdAt),
            source: row?.source === "mision" ? "mision" : "codigo",
          })
        ),
        missions: {
          started: Boolean(data.missions?.started),
          completedDays: toNumber(data.missions?.completedDays),
          completed: Boolean(data.missions?.completed),
          reward:
            data.missions?.reward === "robux80" ||
            data.missions?.reward === "diamantes100"
              ? data.missions.reward
              : null,
          rewardStatus:
            data.missions?.rewardStatus === "delivered"
              ? "delivered"
              : data.missions?.rewardStatus === "pending"
                ? "pending"
                : null,
          totalDone: toNumber(data.missions?.totalDone),
          totalMissions: toNumber(data.missions?.totalMissions) || 35,
        },
        spins: toNumber(data.spins),
        firstSpinAt: toTimestamp(data.firstSpinAt),
        lastSpinAt: toTimestamp(data.lastSpinAt),
        spinEvents: rawSpins.map((row: { createdAt?: unknown }) => ({
          createdAt: toNumber(row?.createdAt),
        })),
        codes: {
          total: toNumber(data.codes?.total),
          ranking: toNumber(data.codes?.ranking),
          roulette: toNumber(data.codes?.roulette),
          firstAt: toTimestamp(data.codes?.firstAt),
          lastAt: toTimestamp(data.codes?.lastAt),
          events: rawCodes.map((row: { createdAt?: unknown; purpose?: unknown }) => ({
            createdAt: toNumber(row?.createdAt),
            purpose: row?.purpose === "ruleta" ? "ruleta" : "codigos",
          })),
        },
      },
    };
  } catch {
    return { profile: null, status: 0 };
  }
}

export function resetRanking(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
