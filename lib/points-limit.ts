/* ============================================================
   Límite de puntos del ranking.

   Este archivo no importa nada de servidor: también puede usarse
   desde el cliente para mostrar la misma regla.
   ============================================================ */

/** Máximo de puntos que una cuenta puede canjear en 3 horas. */
export const RANKING_POINTS_PER_WINDOW = 20;

/** Ventana móvil: cada punto deja de contar 3 horas después. */
export const RANKING_POINTS_WINDOW_MS = 3 * 60 * 60 * 1000;

/** Cierre global de la recepción de puntos: 2026-12-06 05:10 UTC. */
export const RANKING_POINTS_CLOSE_AT = Date.UTC(2026, 11, 6, 5, 10, 0);

/** Duración de la cuenta atrás previa al cierre (para su progreso). */
export const RANKING_POINTS_COUNTDOWN_MS = 11 * 60 * 60 * 1000;

export function isRankingPointsClosed(now = Date.now()): boolean {
  return now >= RANKING_POINTS_CLOSE_AT;
}

export type RankingPointWindowEvent = {
  points: number;
  createdAt: number;
};

export type RankingPointWindowResult = {
  allowed: boolean;
  used: number;
  remaining: number;
  /** Cuándo cabrá el premio que se intenta canjear. */
  retryAt: number | null;
};

/**
 * Comprueba si un premio cabe en la ventana móvil de 3 horas.
 * Si no cabe, calcula cuándo caducarán los puntos antiguos
 * necesarios para poder canjearlo, sin consumir el código.
 */
export function checkRankingPointsWindow(
  events: RankingPointWindowEvent[],
  reward: number,
  now: number
): RankingPointWindowResult {
  const cutoff = now - RANKING_POINTS_WINDOW_MS;
  const recent = events
    .map((event) => ({
      points: Math.max(0, Number(event.points) || 0),
      createdAt: Number(event.createdAt) || 0,
    }))
    .filter((event) => event.createdAt > cutoff)
    .sort((a, b) => a.createdAt - b.createdAt);

  const used = recent.reduce((sum, event) => sum + event.points, 0);
  const remaining = Math.max(0, RANKING_POINTS_PER_WINDOW - used);

  if (used + reward <= RANKING_POINTS_PER_WINDOW) {
    return { allowed: true, used, remaining, retryAt: null };
  }

  /* Puntos que tienen que caducar para que este premio quepa. */
  const needed = used + reward - RANKING_POINTS_PER_WINDOW;
  let freed = 0;
  let retryAt = now + RANKING_POINTS_WINDOW_MS;

  for (const event of recent) {
    freed += event.points;
    if (freed >= needed) {
      retryAt = event.createdAt + RANKING_POINTS_WINDOW_MS;
      break;
    }
  }

  return { allowed: false, used, remaining, retryAt };
}

/** Tiempo de espera corto para el mensaje de error. */
export function formatRankingPointsWait(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (hours > 0 && rest > 0) return `${hours} h ${rest} min`;
  if (hours > 0) return `${hours} h`;
  return `${minutes} min`;
}
