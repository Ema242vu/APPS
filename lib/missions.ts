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
