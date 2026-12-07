/* ============================================================
   Misiones diarias (constantes compartidas cliente/servidor).

   Reglas:
   - 5 misiones por día durante 7 días (35 en total).
   - Cada misión se completa canjeando un código de alpha.
   - Antes de empezar se elige la recompensa final:
     80 Robux o 100 diamantes.
   ============================================================ */

export const MISSIONS_PER_DAY = 5;
export const MISSION_DAYS = 7;
export const MISSION_TOTAL = MISSIONS_PER_DAY * MISSION_DAYS;

/** Zona horaria del sitio: UTC-5 (medianoche local). */
export const MISSION_TIMEZONE_OFFSET_MINUTES = -300;

export type MissionReward = "robux80" | "diamantes100";
export type MissionRewardStatus = "pending" | "delivered";

export type MissionRewardInfo = {
  id: MissionReward;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
};

export const MISSION_REWARDS: Record<MissionReward, MissionRewardInfo> = {
  robux80: {
    id: "robux80",
    label: "80 Robux",
    shortLabel: "Robux",
    icon: "🟢",
    description: "Para tu cuenta de Roblox. La entrega se coordina al completar los 7 días.",
  },
  diamantes100: {
    id: "diamantes100",
    label: "100 Diamantes",
    shortLabel: "Diamantes",
    icon: "💎",
    description: "Para tu juego favorito. La entrega se coordina al completar los 7 días.",
  },
};

export const MISSION_SLOTS = [
  { slot: 1, icon: "✨", title: "Chispa diaria" },
  { slot: 2, icon: "🚀", title: "Impulso alpha" },
  { slot: 3, icon: "🎁", title: "Cofre secreto" },
  { slot: 4, icon: "⚡", title: "Rayo especial" },
  { slot: 5, icon: "🏁", title: "Meta del día" },
] as const;

export type MissionSlotState = {
  slot: number;
  done: boolean;
  points: number;
  completedAt: number | null;
};

export type MissionState = {
  started: boolean;
  reward: MissionReward | null;
  rewardStatus: MissionRewardStatus | null;
  startedAt: number | null;
  /** Día actual 1..7. 0 cuando todavía no ha empezado. */
  currentDay: number;
  completedDays: number;
  /** Misiones completadas del día actual. */
  missionsDone: number;
  missions: MissionSlotState[];
  /** El siguiente día todavía no está desbloqueado. */
  locked: boolean;
  nextDayAt: number | null;
  canSubmit: boolean;
  completed: boolean;
  totalDone: number;
  totalMissions: number;
  timezoneOffsetMinutes: number;
};

export type MissionClaimResult = {
  ok: boolean;
  msg: string;
  points?: number;
  state?: MissionState;
  dayCompleted?: boolean;
  challengeCompleted?: boolean;
};

export type MissionPublicSummary = {
  started: boolean;
  completedDays: number;
  completed: boolean;
  reward: MissionReward | null;
  rewardStatus: MissionRewardStatus | null;
  totalDone: number;
  totalMissions: number;
};

export function isMissionReward(value: unknown): value is MissionReward {
  return value === "robux80" || value === "diamantes100";
}

export function missionRewardLabel(value: MissionReward | null | undefined): string {
  return value ? MISSION_REWARDS[value].label : "Sin recompensa";
}

export function missionRewardIcon(value: MissionReward | null | undefined): string {
  return value ? MISSION_REWARDS[value].icon : "🎁";
}

/** Texto corto para la cuenta atrás hasta el siguiente día. */
export function formatMissionCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  }
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

/* ============================================================
   Racha diaria consecutiva (estilo Duolingo).
   ============================================================ */

/** Días de hito para recompensas de racha diaria. */
export const DAILY_STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365] as const;

/** Recompensas por hitos de racha diaria (solo visuales / simbólicas). */
export type DailyStreakMilestoneReward = {
  days: number;
  label: string;
  icon: string;
  description: string;
};

export const DAILY_STREAK_MILESTONE_REWARDS: DailyStreakMilestoneReward[] = [
  { days: 3, label: "Iniciado", icon: "🔥", description: "3 días seguidos — la llama arde" },
  { days: 7, label: "Semana", icon: "⭐", description: "7 días — una semana completa" },
  { days: 14, label: "Quincena", icon: "🌙", description: "14 días — media luna" },
  { days: 30, label: "Mes", icon: "🌕", description: "30 días — luna llena" },
  { days: 60, label: "Constancia", icon: "💎", description: "60 días — diamante" },
  { days: 100, label: "Centuria", icon: "🏆", description: "100 días — leyenda" },
  { days: 180, label: "Semestre", icon: "👑", description: "180 días — corona" },
  { days: 365, label: "Año", icon: "🌟", description: "365 días — maestro de la racha" },
];

export type DailyStreakState = {
  /** Racha actual (días consecutivos completando al menos 1 misión). */
  currentStreak: number;
  /** Racha más alta histórica. */
  longestStreak: number;
  /** Último día en que se completó una misión (timestamp UTC-5 midnight). */
  lastActiveDay: number | null;
  /** Si la racha está activa hoy (ya completaste al menos 1 misión hoy). */
  activeToday: boolean;
  /** Próximo hito y días que faltan. */
  nextMilestone: { days: number; label: string; icon: string } | null;
  /** Hitos ya alcanzados. */
  achievedMilestones: number[];
};

export type MissionStateWithStreak = MissionState & {
  dailyStreak: DailyStreakState;
};

export type MissionClaimResultWithStreak = MissionClaimResult & {
  dailyStreak?: DailyStreakState;
};

export type MissionPublicSummaryWithStreak = MissionPublicSummary & {
  dailyStreak: DailyStreakState;
};

/** Calcula el timestamp de medianoche UTC-5 para una fecha dada. */
export function getDayStartUTC5(date = new Date()): number {
  const offsetMs = MISSION_TIMEZONE_OFFSET_MINUTES * 60 * 1000;
  const shifted = new Date(date.getTime() + offsetMs);
  return Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate()
  ) - offsetMs;
}

/** Verifica si dos timestamps caen en días consecutivos (UTC-5). */
export function areConsecutiveDays(dayA: number, dayB: number): boolean {
  const DAY_MS = 24 * 60 * 60 * 1000;
  return Math.abs(dayA - dayB) === DAY_MS;
}

/** Calcula el estado de racha diaria a partir del perfil. */
export function computeDailyStreak(
  lastActiveDay: number | null,
  currentStreak: number,
  longestStreak: number,
  now = Date.now()
): DailyStreakState {
  const todayStart = getDayStartUTC5(new Date(now));
  const activeToday = lastActiveDay === todayStart;

  let current = currentStreak;
  if (lastActiveDay !== null) {
    const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
    if (lastActiveDay === yesterdayStart) {
      // Racha continua
    } else if (lastActiveDay < yesterdayStart) {
      // Racha rota
      current = 0;
    }
    // Si lastActiveDay === todayStart, current se mantiene
  }

  const achieved = DAILY_STREAK_MILESTONES.filter((d) => d <= current);
  const next = DAILY_STREAK_MILESTONES.find((d) => d > current) ?? null;
  const nextMilestone = next
    ? { days: next, label: DAILY_STREAK_MILESTONE_REWARDS.find((r) => r.days === next)?.label ?? "", icon: DAILY_STREAK_MILESTONE_REWARDS.find((r) => r.days === next)?.icon ?? "" }
    : null;

  return {
    currentStreak: current,
    longestStreak: Math.max(longestStreak, current),
    lastActiveDay,
    activeToday,
    nextMilestone,
    achievedMilestones: achieved,
  };
}
