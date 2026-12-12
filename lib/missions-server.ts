/* ============================================================
   Misiones diarias — lógica de servidor (Cloudflare D1).

   - 5 misiones por día durante 7 días.
   - Cada misión se completa con un código de alpha sin canjear.
   - El código NO suma puntos al ranking (sistemas separados).
     Al usarse en una misión, el código queda marcado como canjeado
     y no podrá usarse en el ranking.
   - La recompensa (80 Robux / 100 diamantes) se elige al empezar.
   - El siguiente día se abre a medianoche UTC-5.
   ============================================================ */

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1DatabaseLike } from "@/lib/d1-types";
import {
  claimCodePoints,
  type RankingPointSource,
  CODE_POINTS,
} from "@/lib/codes-server";
import {
  MISSION_DAYS,
  MISSION_TIMEZONE_OFFSET_MINUTES,
  MISSIONS_PER_DAY,
  MISSION_TOTAL,
  formatMissionCountdown,
  isMissionReward,
  type MissionClaimResult,
  type MissionPublicSummary,
  type MissionReward,
  type MissionRewardStatus,
  type MissionState,
  type MissionSlotState,
  DAILY_STREAK_MILESTONES,
  DAILY_STREAK_MILESTONE_REWARDS,
  type DailyStreakState,
  type MissionStateWithStreak,
  type MissionClaimResultWithStreak,
  type MissionPublicSummaryWithStreak,
  getDayStartUTC5,
  computeDailyStreak,
} from "@/lib/missions";

type Db = D1DatabaseLike;

type MissionProfileRow = {
  username?: string;
  reward?: string | null;
  started_at?: number;
  current_day?: number;
  completed_days?: number;
  next_day_at?: number | null;
  completed_at?: number | null;
  reward_status?: string | null;
  reward_delivered_at?: number | null;
  updated_at?: number;
  /* Racha diaria consecutiva (estilo Duolingo). */
  daily_streak_current?: number;
  daily_streak_longest?: number;
  daily_streak_last_day?: number | null;
};

type MissionCompletionRow = {
  slot?: number;
  points?: number;
  created_at?: number;
};

const MISSION_SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS mission_profiles (
     username TEXT PRIMARY KEY,
     reward TEXT NOT NULL,
     started_at INTEGER NOT NULL,
     current_day INTEGER NOT NULL DEFAULT 1,
     completed_days INTEGER NOT NULL DEFAULT 0,
     next_day_at INTEGER,
     completed_at INTEGER,
     reward_status TEXT NOT NULL DEFAULT 'pending',
     reward_delivered_at INTEGER,
     updated_at INTEGER NOT NULL,
     /* Racha diaria consecutiva. */
     daily_streak_current INTEGER NOT NULL DEFAULT 0,
     daily_streak_longest INTEGER NOT NULL DEFAULT 0,
     daily_streak_last_day INTEGER
   )`,
  `CREATE INDEX IF NOT EXISTS idx_mission_profiles_completed
     ON mission_profiles (completed_days DESC, completed_at ASC)`,
  `CREATE TABLE IF NOT EXISTS mission_completions (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     username TEXT NOT NULL,
     day INTEGER NOT NULL,
     slot INTEGER NOT NULL,
     code TEXT NOT NULL UNIQUE,
     points INTEGER NOT NULL DEFAULT 0,
     created_at INTEGER NOT NULL,
     UNIQUE (username, day, slot)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_mission_completions_user
     ON mission_completions (username, day, slot)`,
];

let schemaPromise: Promise<void> | null = null;

async function getDb(): Promise<Db> {
  const { env } = await getCloudflareContext();
  const db = env.DB;
  if (!db) throw new Error("Base de datos no disponible");
  return db;
}

async function ensureSchema(db: Db): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      if (typeof db.batch === "function") {
        await db.batch(MISSION_SCHEMA_SQL.map((sql) => db.prepare(sql)));
      } else {
        for (const sql of MISSION_SCHEMA_SQL) {
          await db.prepare(sql).run();
        }
      }

      /* Migración: añadir columnas de racha diaria si no existen. */
      try {
        const info = (await db
          .prepare(`PRAGMA table_info(mission_profiles)`)
          .all()) as { results?: { name?: string }[] };
        const cols = new Set((info.results ?? []).map((c) => c.name));
        if (!cols.has("daily_streak_current")) {
          await db.prepare(`ALTER TABLE mission_profiles ADD COLUMN daily_streak_current INTEGER NOT NULL DEFAULT 0`).run();
        }
        if (!cols.has("daily_streak_longest")) {
          await db.prepare(`ALTER TABLE mission_profiles ADD COLUMN daily_streak_longest INTEGER NOT NULL DEFAULT 0`).run();
        }
        if (!cols.has("daily_streak_last_day")) {
          await db.prepare(`ALTER TABLE mission_profiles ADD COLUMN daily_streak_last_day INTEGER`).run();
        }
      } catch (error) {
        try {
          console.error(`[missions-schema] daily streak migration: ${String(error)}`);
        } catch {}
      }
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

export async function ensureMissionsSchema(): Promise<void> {
  const db = await getDb();
  await ensureSchema(db);
}

function normalizeUsername(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 40) : "";
}

function normalizeCode(value: unknown): string {
  return typeof value === "string" ? value.trim().toUpperCase().slice(0, 40) : "";
}

function clamp(value: unknown, min: number, max: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

/** Próxima medianoche en UTC-5 (la hora local del sitio). */
export function getNextMissionDayAt(now = Date.now()): number {
  const offsetMs = MISSION_TIMEZONE_OFFSET_MINUTES * 60 * 1000;
  const shifted = new Date(now + offsetMs);
  const nextMidnight = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate() + 1
  );
  return nextMidnight - offsetMs;
}

function emptyMissions(): MissionSlotState[] {
  return Array.from({ length: MISSIONS_PER_DAY }, (_, index) => ({
    slot: index + 1,
    done: false,
    points: 0,
    completedAt: null,
  }));
}

function emptyState(): MissionStateWithStreak {
  const now = Date.now();
  const dailyStreak = computeDailyStreak(null, 0, 0, now);
  return {
    started: false,
    reward: null,
    rewardStatus: null,
    startedAt: null,
    currentDay: 0,
    completedDays: 0,
    missionsDone: 0,
    missions: emptyMissions(),
    locked: false,
    nextDayAt: null,
    canSubmit: false,
    completed: false,
    totalDone: 0,
    totalMissions: MISSION_TOTAL,
    timezoneOffsetMinutes: MISSION_TIMEZONE_OFFSET_MINUTES,
    dailyStreak,
  };
}

function buildState(
  profile: MissionProfileRow,
  rows: MissionCompletionRow[],
  totalDone: number,
  now: number
): MissionStateWithStreak {
  const currentDay = clamp(profile.current_day, 1, MISSION_DAYS);
  const completedDays = clamp(profile.completed_days, 0, MISSION_DAYS);
  const nextDayAt = Number(profile.next_day_at ?? 0) || null;
  const completed = Boolean(profile.completed_at) || completedDays >= MISSION_DAYS;
  const bySlot = new Map<number, MissionCompletionRow>();

  for (const row of rows) {
    const slot = clamp(row.slot, 1, MISSIONS_PER_DAY);
    bySlot.set(slot, row);
  }

  const missions = Array.from({ length: MISSIONS_PER_DAY }, (_, index) => {
    const slot = index + 1;
    const row = bySlot.get(slot);
    return {
      slot,
      done: Boolean(row),
      points: Number(row?.points ?? 0),
      completedAt: row ? Number(row.created_at ?? 0) : null,
    };
  });

  const missionsDone = missions.filter((mission) => mission.done).length;
  const locked = Boolean(nextDayAt && now < nextDayAt);

  const dailyStreak = computeDailyStreak(
    profile.daily_streak_last_day ?? null,
    profile.daily_streak_current ?? 0,
    profile.daily_streak_longest ?? 0,
    now
  );

  return {
    started: true,
    reward: isMissionReward(profile.reward) ? profile.reward : null,
    rewardStatus:
      profile.reward_status === "delivered" ? "delivered" : "pending",
    startedAt: Number(profile.started_at ?? 0) || null,
    currentDay,
    completedDays,
    missionsDone,
    missions,
    locked,
    nextDayAt,
    canSubmit: !completed && !locked && missionsDone < MISSIONS_PER_DAY,
    completed,
    totalDone: Math.max(0, Number(totalDone) || 0),
    totalMissions: MISSION_TOTAL,
    timezoneOffsetMinutes: MISSION_TIMEZONE_OFFSET_MINUTES,
    dailyStreak,
  };
}

async function readProfile(db: Db, username: string): Promise<MissionProfileRow | null> {
  return (await db
    .prepare(
      `SELECT username, reward, started_at, current_day, completed_days,
              next_day_at, completed_at, reward_status, reward_delivered_at, updated_at,
              daily_streak_current, daily_streak_longest, daily_streak_last_day
       FROM mission_profiles
       WHERE username = ?
       LIMIT 1`
    )
    .bind(username)
    .first<MissionProfileRow>()) as MissionProfileRow | null;
}

async function readDayRows(
  db: Db,
  username: string,
  day: number
): Promise<MissionCompletionRow[]> {
  const { results } = await db
    .prepare(
      `SELECT slot, points, created_at
       FROM mission_completions
       WHERE username = ? AND day = ?
       ORDER BY slot ASC`
    )
    .bind(username, day)
    .all<MissionCompletionRow>();
  return results ?? [];
}

async function readTotalDone(db: Db, username: string): Promise<number> {
  const row = (await db
    .prepare("SELECT COUNT(*) AS total FROM mission_completions WHERE username = ?")
    .bind(username)
    .first<{ total?: number }>()) as { total?: number } | null;
  return Math.max(0, Number(row?.total ?? 0));
}

async function loadState(db: Db, username: string): Promise<MissionStateWithStreak> {
  const profile = await readProfile(db, username);
  if (!profile) return emptyState();

  const currentDay = clamp(profile.current_day, 1, MISSION_DAYS);
  const [rows, totalDone] = await Promise.all([
    readDayRows(db, username, currentDay),
    readTotalDone(db, username),
  ]);

  return buildState(profile, rows, totalDone, Date.now());
}

export async function getMissionState(usernameInput: string): Promise<MissionStateWithStreak> {
  const username = normalizeUsername(usernameInput);
  if (!username) return emptyState();

  const db = await getDb();
  await ensureSchema(db);
  return loadState(db, username);
}

/**
 * Avanza el perfil cuando el día actual ya tiene las 5 misiones.
 * Es idempotente: el UPDATE condicional impide contar dos veces.
 */
async function advanceDayIfComplete(
  db: Db,
  username: string,
  profile: MissionProfileRow,
  now: number
): Promise<{ dayCompleted: boolean; challengeCompleted: boolean; completedDay: number }> {
  const currentDay = clamp(profile.current_day, 1, MISSION_DAYS);
  const oldCompletedDays = clamp(profile.completed_days, 0, MISSION_DAYS);
  const countRow = (await db
    .prepare(
      "SELECT COUNT(*) AS total FROM mission_completions WHERE username = ? AND day = ?"
    )
    .bind(username, currentDay)
    .first<{ total?: number }>()) as { total?: number } | null;

  if (Number(countRow?.total ?? 0) < MISSIONS_PER_DAY) {
    return {
      dayCompleted: false,
      challengeCompleted: Boolean(profile.completed_at) || oldCompletedDays >= MISSION_DAYS,
      completedDay: currentDay,
    };
  }

  const nextMidnight = getNextMissionDayAt(now);
  const result = (await db
    .prepare(
      `UPDATE mission_profiles
       SET completed_days = completed_days + 1,
           current_day = CASE
             WHEN completed_days + 1 >= ? THEN ?
             ELSE completed_days + 2
           END,
           next_day_at = CASE
             WHEN completed_days + 1 >= ? THEN NULL
             ELSE ?
           END,
           completed_at = CASE
             WHEN completed_days + 1 >= ? THEN ?
             ELSE completed_at
           END,
           updated_at = ?
       WHERE username = ?
         AND completed_days = ?
         AND completed_at IS NULL`
    )
    .bind(
      MISSION_DAYS,
      MISSION_DAYS,
      MISSION_DAYS,
      nextMidnight,
      MISSION_DAYS,
      now,
      now,
      username,
      oldCompletedDays
    )
    .run()) as { meta?: { changes?: number } } | null;

  if ((result?.meta?.changes ?? 0) > 0) {
    return {
      dayCompleted: true,
      challengeCompleted: oldCompletedDays + 1 >= MISSION_DAYS,
      completedDay: currentDay,
    };
  }

  const latest = await readProfile(db, username);
  const latestCompletedDays = clamp(latest?.completed_days, 0, MISSION_DAYS);

  return {
    dayCompleted: latestCompletedDays > oldCompletedDays,
    challengeCompleted:
      Boolean(latest?.completed_at) || latestCompletedDays >= MISSION_DAYS,
    completedDay: currentDay,
  };
}

export async function startMissionChallenge(
  usernameInput: string,
  rewardInput: unknown
): Promise<{ ok: boolean; msg: string; state?: MissionState }> {
  const username = normalizeUsername(usernameInput);
  if (!username) return { ok: false, msg: "Inicia sesión para empezar la racha." };
  if (!isMissionReward(rewardInput)) {
    return { ok: false, msg: "Elige 80 Robux o 100 diamantes para empezar." };
  }

  const db = await getDb();
  await ensureSchema(db);

  const existing = await readProfile(db, username);
  if (existing) {
    return {
      ok: false,
      msg: "Ya empezaste tu racha de 7 días. Sigue completando tus misiones diarias.",
      state: await loadState(db, username),
    };
  }

  const now = Date.now();
  const todayStart = getDayStartUTC5(new Date(now));

  try {
    await db
      .prepare(
        `INSERT INTO mission_profiles
           (username, reward, started_at, current_day, completed_days,
            next_day_at, completed_at, reward_status, reward_delivered_at, updated_at,
            daily_streak_current, daily_streak_longest, daily_streak_last_day)
         VALUES (?, ?, ?, 1, 0, NULL, NULL, 'pending', NULL, ?, 0, 0, ?)`
      )
      .bind(username, rewardInput, now, now, todayStart)
      .run();
  } catch {
    return {
      ok: false,
      msg: "Ya empezaste tu racha de 7 días.",
      state: await loadState(db, username),
    };
  }

  return {
    ok: true,
    msg: "¡Racha iniciada! Completa las 5 misiones de hoy.",
    state: await loadState(db, username),
  };
}

/**
 * Completa la siguiente misión del día con un código sin canjear.
 *
 * El cupo de la misión se reserva antes de canjear el código. Si el
 * canje falla (código usado, caducado o límite de puntos), la reserva
 * se borra y el código no se gasta.
 */
export async function claimMissionCode(input: {
  username: string;
  code: string;
  profilePhoto?: string | null;
}): Promise<MissionClaimResult> {
  const username = normalizeUsername(input.username);
  const code = normalizeCode(input.code);

  if (!username) return { ok: false, msg: "Inicia sesión para completar la misión." };
  if (!code) return { ok: false, msg: "Escribe tu código." };

  const db = await getDb();
  await ensureSchema(db);

  const now = Date.now();
  const profile = await readProfile(db, username);

  if (!profile) {
    return {
      ok: false,
      msg: "Primero elige tu recompensa y empieza la racha de 7 días.",
      state: emptyState(),
    };
  }

  if (profile.completed_at || clamp(profile.completed_days, 0, MISSION_DAYS) >= MISSION_DAYS) {
    return {
      ok: false,
      msg: "Ya completaste los 7 días. Tu recompensa quedó registrada.",
      state: await loadState(db, username),
    };
  }

  const currentDay = clamp(profile.current_day, 1, MISSION_DAYS);
  const nextDayAt = Number(profile.next_day_at ?? 0) || null;

  if (nextDayAt && now < nextDayAt) {
    return {
      ok: false,
      msg: `El Día ${currentDay} se abre en ${formatMissionCountdown(
        nextDayAt - now
      )}. Vuelve entonces para seguir la racha.`,
      state: await loadState(db, username),
    };
  }

  const rows = await readDayRows(db, username, currentDay);
  const doneSlots = new Set(rows.map((row) => clamp(row.slot, 1, MISSIONS_PER_DAY)));

  if (doneSlots.size >= MISSIONS_PER_DAY) {
    const advanced = await advanceDayIfComplete(db, username, profile, now);
    return {
      ok: false,
      msg: advanced.challengeCompleted
        ? "¡Racha de 7 días completada! Tu recompensa ya está registrada."
        : `El Día ${currentDay} ya está completo. El siguiente día se abre a medianoche.`,
      state: await loadState(db, username),
      dayCompleted: advanced.dayCompleted,
      challengeCompleted: advanced.challengeCompleted,
    };
  }

  let slot = 1;
  while (doneSlots.has(slot)) slot += 1;

  /* Reserva atómica del cupo: evita que dos peticiones a la vez
     completen la misma misión o usen el mismo código dos veces. */
  try {
    await db
      .prepare(
        `INSERT INTO mission_completions
           (username, day, slot, code, points, created_at)
         VALUES (?, ?, ?, ?, 0, ?)`
      )
      .bind(username, currentDay, slot, code, now)
      .run();
  } catch {
    return {
      ok: false,
      msg: "Esa misión ya se completó o ese código ya se usó en otra misión. Prueba con otro código.",
      state: await loadState(db, username),
    };
  }

  /* Valida y consume el código para la misión (sin sumar al ranking).
     El código debe existir, pertenecer al usuario, no estar canjeado (points = 0)
     y no haber caducado. */
  const codeRow = (await db
    .prepare(
      `SELECT code, username, reward, expires_at, points
       FROM user_codes
       WHERE code = ?`
    )
    .bind(code)
    .first<{
      code: string;
      username: string;
      reward?: number | null;
      expires_at: number;
      points: number;
    }>()) as {
    code: string;
    username: string;
    reward?: number | null;
    expires_at: number;
    points: number;
  } | null;

  if (!codeRow) {
    await db
      .prepare(
        `DELETE FROM mission_completions
         WHERE username = ? AND day = ? AND slot = ? AND code = ? AND points = 0`
      )
      .bind(username, currentDay, slot, code)
      .run()
      .catch(() => null);
    return {
      ok: false,
      msg: "Ese código no existe.",
      state: await loadState(db, username),
    };
  }

  if (codeRow.username !== username) {
    await db
      .prepare(
        `DELETE FROM mission_completions
         WHERE username = ? AND day = ? AND slot = ? AND code = ? AND points = 0`
      )
      .bind(username, currentDay, slot, code)
      .run()
      .catch(() => null);
    return {
      ok: false,
      msg: "Ese código no pertenece a tu cuenta.",
      state: await loadState(db, username),
    };
  }

  if (codeRow.expires_at <= now) {
    await db
      .prepare(
        `DELETE FROM mission_completions
         WHERE username = ? AND day = ? AND slot = ? AND code = ? AND points = 0`
      )
      .bind(username, currentDay, slot, code)
      .run()
      .catch(() => null);
    return {
      ok: false,
      msg: "Ese código ya caducó.",
      state: await loadState(db, username),
    };
  }

  if (codeRow.points > 0) {
    await db
      .prepare(
        `DELETE FROM mission_completions
         WHERE username = ? AND day = ? AND slot = ? AND code = ? AND points = 0`
      )
      .bind(username, currentDay, slot, code)
      .run()
      .catch(() => null);
    return {
      ok: false,
      msg: "Ese código ya se canjeó (en el ranking o en otra misión).",
      state: await loadState(db, username),
    };
  }

  const reward = Number(codeRow.reward ?? CODE_POINTS);

  /* Marca el código como usado para misión: ponemos sus puntos y
     claimed_at, pero NO llamamos a addRankingPoints. Así el ranking
     lo verá como ya canjeado y no permitirá usarlo allí. */
  await db
    .prepare(
      `UPDATE user_codes
       SET points = ?, claimed_at = ?, purpose = 'mision'
       WHERE code = ?`
    )
    .bind(reward, now, code)
    .run();

  /* Guarda los puntos de la misión (solo para mostrar en la UI). */
  const updateResult = await db
    .prepare(
      `UPDATE mission_completions
       SET points = ?
       WHERE username = ? AND day = ? AND slot = ? AND code = ?`
    )
    .bind(reward, username, currentDay, slot, code)
    .run() as { meta?: { changes?: number } } | null;

  if ((updateResult?.meta?.changes ?? 0) === 0) {
    /* Si el UPDATE no afectó filas, algo falló. Intentamos leer para verificar. */
    const checkRow = await db
      .prepare(`SELECT points FROM mission_completions WHERE username = ? AND day = ? AND slot = ? AND code = ?`)
      .bind(username, currentDay, slot, code)
      .first<{ points?: number }>();

    if (!checkRow || (checkRow.points ?? 0) === 0) {
      console.error(`[missions] UPDATE points failed for ${username} day ${currentDay} slot ${slot} code ${code}`);
    }
  }

  /* Actualiza la racha diaria consecutiva (estilo Duolingo). */
  const todayStart = getDayStartUTC5(new Date(now));
  const lastDay = profile.daily_streak_last_day ?? null;
  let newCurrentStreak = profile.daily_streak_current ?? 0;
  let newLongestStreak = profile.daily_streak_longest ?? 0;

  if (lastDay !== todayStart) {
    const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
    if (lastDay === yesterdayStart) {
      // Día consecutivo: incrementar racha
      newCurrentStreak += 1;
    } else if (lastDay === null || lastDay < yesterdayStart) {
      // Racha rota o primera vez: empezar en 1
      newCurrentStreak = 1;
    }
    // Si lastDay === todayStart, no cambiar (ya completó una misión hoy)
    newLongestStreak = Math.max(newLongestStreak, newCurrentStreak);

    await db
      .prepare(
        `UPDATE mission_profiles
         SET daily_streak_current = ?,
             daily_streak_longest = ?,
             daily_streak_last_day = ?,
             updated_at = ?
         WHERE username = ?`
      )
      .bind(newCurrentStreak, newLongestStreak, todayStart, now, username)
      .run();
  }

  const advanced = await advanceDayIfComplete(db, username, profile, now);
  const state = await loadState(db, username);

  let msg = `¡Misión ${slot} completada!`;

  if (advanced.challengeCompleted) {
    msg = "¡Racha de 7 días completada! Tu recompensa quedó registrada y está en revisión.";
  } else if (advanced.dayCompleted) {
    msg = `¡Día ${currentDay} completado! Ya tienes ${state.completedDays} de 7 días. Vuelve a medianoche para el siguiente día.`;
  }

  return {
    ok: true,
    msg,
    points: reward,
    state,
    dayCompleted: advanced.dayCompleted,
    challengeCompleted: advanced.challengeCompleted,
  };
}

/* ------------------------------------------------------------
   Resumen público (para el perfil)
   ------------------------------------------------------------ */

function emptyPublicSummary(): MissionPublicSummaryWithStreak {
  const dailyStreak = computeDailyStreak(null, 0, 0, Date.now());
  return {
    started: false,
    completedDays: 0,
    completed: false,
    reward: null,
    rewardStatus: null,
    totalDone: 0,
    totalMissions: MISSION_TOTAL,
    dailyStreak,
  };
}

export async function getMissionPublicSummary(
  usernameInput: string
): Promise<MissionPublicSummaryWithStreak> {
  const username = normalizeUsername(usernameInput);
  if (!username) return emptyPublicSummary();

  try {
    const db = await getDb();
    await ensureSchema(db);
    const profile = await readProfile(db, username);
    if (!profile) return emptyPublicSummary();

    const totalDone = await readTotalDone(db, username);
    const completedDays = clamp(profile.completed_days, 0, MISSION_DAYS);
    const dailyStreak = computeDailyStreak(
      profile.daily_streak_last_day ?? null,
      profile.daily_streak_current ?? 0,
      profile.daily_streak_longest ?? 0,
      Date.now()
    );

    return {
      started: true,
      completedDays,
      completed: Boolean(profile.completed_at) || completedDays >= MISSION_DAYS,
      reward: isMissionReward(profile.reward) ? profile.reward : null,
      rewardStatus:
        profile.reward_status === "delivered" ? "delivered" : "pending",
      totalDone,
      totalMissions: MISSION_TOTAL,
      dailyStreak,
    };
  } catch {
    return emptyPublicSummary();
  }
}

/* ------------------------------------------------------------
   Administración de recompensas
   ------------------------------------------------------------ */

export type MissionAdminRow = {
  username: string;
  profilePhoto: string | null;
  reward: MissionReward | null;
  startedAt: number;
  currentDay: number;
  completedDays: number;
  completedAt: number | null;
  rewardStatus: MissionRewardStatus;
  rewardDeliveredAt: number | null;
  totalDone: number;
  lastMissionAt: number | null;
  /* Racha diaria consecutiva. */
  dailyStreakCurrent: number;
  dailyStreakLongest: number;
  dailyStreakLastDay: number | null;
};

export type MissionAdminStats = {
  started: number;
  completed: number;
  pending: number;
  delivered: number;
  robux: number;
  diamantes: number;
};

export async function listMissionAdmin(search = ""): Promise<{
  stats: MissionAdminStats;
  listado: MissionAdminRow[];
}> {
  const db = await getDb();
  await ensureSchema(db);

  const term = `%${search.trim().slice(0, 40)}%`;

  const statsRow = (await db
    .prepare(
      `SELECT
         COUNT(*) AS started,
         COALESCE(SUM(CASE WHEN completed_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS completed,
         COALESCE(SUM(CASE WHEN completed_at IS NOT NULL AND reward_status = 'pending' THEN 1 ELSE 0 END), 0) AS pending,
         COALESCE(SUM(CASE WHEN reward_status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered,
         COALESCE(SUM(CASE WHEN completed_at IS NOT NULL AND reward = 'robux80' THEN 1 ELSE 0 END), 0) AS robux,
         COALESCE(SUM(CASE WHEN completed_at IS NOT NULL AND reward = 'diamantes100' THEN 1 ELSE 0 END), 0) AS diamantes
       FROM mission_profiles`
    )
    .first<Record<string, number>>()) as Record<string, number> | null;

  const { results } = await db
    .prepare(
      `SELECT p.username, p.reward, p.started_at, p.current_day, p.completed_days,
              p.completed_at, p.reward_status, p.reward_delivered_at,
              p.daily_streak_current, p.daily_streak_longest, p.daily_streak_last_day,
              a.profile_photo,
              (SELECT COUNT(*) FROM mission_completions c WHERE c.username = p.username) AS total_done,
              (SELECT MAX(created_at) FROM mission_completions c WHERE c.username = p.username) AS last_mission_at
       FROM mission_profiles p
       LEFT JOIN accounts a ON a.username = p.username
       WHERE p.username LIKE ?
       ORDER BY
         CASE WHEN p.completed_at IS NOT NULL THEN 0 ELSE 1 END,
         p.completed_at DESC,
         p.updated_at DESC
       LIMIT 200`
    )
    .bind(term)
    .all<Record<string, unknown>>();

  const listado: MissionAdminRow[] = (results ?? []).map((row) => ({
    username: String(row.username ?? ""),
    profilePhoto:
      typeof row.profile_photo === "string" && row.profile_photo
        ? row.profile_photo
        : null,
    reward: isMissionReward(row.reward) ? row.reward : null,
    startedAt: Number(row.started_at ?? 0),
    currentDay: clamp(row.current_day, 1, MISSION_DAYS),
    completedDays: clamp(row.completed_days, 0, MISSION_DAYS),
    completedAt: Number(row.completed_at ?? 0) || null,
    rewardStatus: row.reward_status === "delivered" ? "delivered" : "pending",
    rewardDeliveredAt: Number(row.reward_delivered_at ?? 0) || null,
    totalDone: Math.max(0, Number(row.total_done ?? 0)),
    lastMissionAt: Number(row.last_mission_at ?? 0) || null,
    dailyStreakCurrent: Number(row.daily_streak_current ?? 0),
    dailyStreakLongest: Number(row.daily_streak_longest ?? 0),
    dailyStreakLastDay: Number(row.daily_streak_last_day ?? 0) || null,
  }));

  return {
    stats: {
      started: Number(statsRow?.started ?? 0),
      completed: Number(statsRow?.completed ?? 0),
      pending: Number(statsRow?.pending ?? 0),
      delivered: Number(statsRow?.delivered ?? 0),
      robux: Number(statsRow?.robux ?? 0),
      diamantes: Number(statsRow?.diamantes ?? 0),
    },
    listado,
  };
}

export async function setMissionRewardDelivered(
  usernameInput: string,
  delivered: boolean
): Promise<{ ok: boolean; msg: string }> {
  const username = normalizeUsername(usernameInput);
  if (!username) return { ok: false, msg: "Usuario no válido." };

  const db = await getDb();
  await ensureSchema(db);
  const now = Date.now();

  await db
    .prepare(
      `UPDATE mission_profiles
       SET reward_status = ?,
           reward_delivered_at = ?,
           updated_at = ?
       WHERE username = ?
         AND completed_at IS NOT NULL`
    )
    .bind(delivered ? "delivered" : "pending", delivered ? now : null, now, username)
    .run();

  const latest = await readProfile(db, username);
  const expectedStatus = delivered ? "delivered" : "pending";
  const currentStatus =
    latest?.reward_status === "delivered" ? "delivered" : "pending";

  if (!latest?.completed_at || currentStatus !== expectedStatus) {
    return {
      ok: false,
      msg: "Esa cuenta todavía no completó los 7 días o no existe.",
    };
  }

  return {
    ok: true,
    msg: delivered
      ? "Recompensa marcada como entregada."
      : "Recompensa devuelta a pendiente.",
  };
}
