/* ============================================================
   Ruleta de premios — constantes compartidas (cliente + servidor).

   IMPORTANTE: este archivo NO puede importar nada de servidor
   (Cloudflare/D1) porque también lo usa el cliente.
   ============================================================ */

export type RouletteSegment = {
  /** Texto que se ve en la ruleta. */
  label: string;
  /** Tipo de premio. */
  kind: "nada" | "robux" | "diamantes";
  /** Cantidad de robux o diamantes (0 si no hay premio). */
  amount: number;
  /** Color del sector en la ruleta. */
  color: string;
};

/**
 * 20 sectores. Los premios grandes (80 robux y 100 diamantes) tienen
 * sólo 1 sector cada uno → 5% de probabilidad cada uno.
 */
export const ROULETTE_SEGMENTS: RouletteSegment[] = [
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "5 Diamantes", kind: "diamantes", amount: 5, color: "#22d3ee" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "10 Robux", kind: "robux", amount: 10, color: "#ef4444" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "25 Diamantes", kind: "diamantes", amount: 25, color: "#06b6d4" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "50 Robux", kind: "robux", amount: 50, color: "#f97316" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "100 Diamantes", kind: "diamantes", amount: 100, color: "#0ea5e9" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "10 Robux", kind: "robux", amount: 10, color: "#dc2626" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "5 Diamantes", kind: "diamantes", amount: 5, color: "#67e8f9" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "25 Diamantes", kind: "diamantes", amount: 25, color: "#0891b2" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "80 Robux", kind: "robux", amount: 80, color: "#f59e0b" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#1e293b" },
];

/** Cada cuántos giros se garantiza un regalo. */
export const ROULETTE_GIFT_EVERY = 250;

/** Regalo garantizado (se entrega en el giro 250, 500, 750...). */
export const ROULETTE_GIFT = {
  label: "500 Robux + 1.000 Diamantes",
  robux: 500,
  diamantes: 1000,
  color: "#facc15",
};

/** Probabilidad (en %) de los premios grandes, para mostrarlo en la UI. */
export const ROULETTE_ODDS = {
  robux80: 5,
  diamantes100: 5,
} as const;
