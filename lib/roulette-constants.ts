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
 *
 * IMPORTANTE: el mínimo para canjear es 80 Robux o 100 Diamantes,
 * por eso no hay premios más pequeños: si no se pueden cambiar, no
 * tienen sentido.
 */
export const ROULETTE_SEGMENTS: RouletteSegment[] = [
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "80 Robux", kind: "robux", amount: 80, color: "#f59e0b" },
  { label: "Nada", kind: "nada", amount: 0, color: "#1e293b" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#1e293b" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#1e293b" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#1e293b" },
  { label: "100 Diamantes", kind: "diamantes", amount: 100, color: "#0ea5e9" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#1e293b" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
  { label: "Nada", kind: "nada", amount: 0, color: "#1e293b" },
  { label: "Nada", kind: "nada", amount: 0, color: "#334155" },
];

/** Mínimos para poder canjear un premio. */
export const ROULETTE_MIN = {
  robux: 80,
  diamantes: 100,
} as const;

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
