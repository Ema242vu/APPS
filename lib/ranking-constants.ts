/* ============================================================
   Constantes compartidas del ranking de descargas.

   IMPORTANTE: este archivo NO puede importar nada de servidor
   (Cloudflare/D1) porque también lo usa el cliente.
   ============================================================ */

/**
 * Número de "pasos" de verificación antes de habilitar la descarga.
 *
 * AHORA LA DESCARGA ES DIRECTA: no hay pasos de verificación (el
 * anuncio lo pone el propio link de alpha de cada app). Se mantiene
 * el valor 1 porque el servidor lo usa como estado final de la
 * sesión de descarga.
 */
export const RANKING_TOTAL_STEPS = 1;

/** Límites anti-abuso del ranking (se aplican en el servidor). */
export const RANKING_LIMITS = {
  /** Duración máxima de una sesión de verificación (30 minutos). */
  sessionTtlMs: 30 * 60 * 1000,
  /** Tiempo mínimo entre pasos: evita bots que avanzan a velocidad. */
  minStepMs: 1500,
  /** Una misma app sólo suma al ranking una vez cada 1 hora. */
  cooldownPerAppMs: 60 * 60 * 1000,
  /** Máximo de descargas verificadas por cuenta y hora. */
  maxPerHour: 12,
  /** Máximo de descargas verificadas por cuenta y día. */
  maxPerDay: 40,
  /** Máximo de sesiones abiertas por IP y hora. */
  maxSessionsPerIpPerHour: 40,
  /** Máximo de descargas verificadas por IP y día. */
  maxCountedPerIpPerDay: 60,
} as const;
