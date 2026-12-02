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
 * La ruleta se dibuja con 80 sectores: 8 premios (uno cada uno) y
 * 72 "Nada". Eso NO cambia: el dibujo es siempre el mismo.
 *
 * El sorteo real lo hace el servidor con pesos (no por sector): en
 * total los premios salen un ROULETTE_PRIZE_CHANCE % y el resto es
 * "Nada". Así los premios son mucho más raros que su proporción
 * visual, sin tocar la ruleta.
 *
 * El mínimo para canjear sigue siendo 80 Robux o 100 Diamantes
 * (los premios pequeños sirven para ir sumando).
 */

/** Posición (índice de sector) de cada premio. */
const PRIZE_SECTORS: {
  at: number;
  label: string;
  kind: "robux" | "diamantes";
  amount: number;
  color: string;
}[] = [
  { at: 5, label: "80 Robux", kind: "robux", amount: 80, color: "#f59e0b" },
  { at: 15, label: "100 Diamantes", kind: "diamantes", amount: 100, color: "#0ea5e9" },
  { at: 25, label: "20 Robux", kind: "robux", amount: 20, color: "#fb923c" },
  { at: 35, label: "25 Diamantes", kind: "diamantes", amount: 25, color: "#22d3ee" },
  { at: 45, label: "15 Robux", kind: "robux", amount: 15, color: "#f97316" },
  { at: 55, label: "10 Diamantes", kind: "diamantes", amount: 10, color: "#38bdf8" },
  { at: 65, label: "10 Robux", kind: "robux", amount: 10, color: "#fdba74" },
  { at: 75, label: "5 Diamantes", kind: "diamantes", amount: 5, color: "#67e8f9" },
];

/** Número total de sectores de la ruleta. */
export const ROULETTE_SEGMENT_COUNT = 80;

export const ROULETTE_SEGMENTS: RouletteSegment[] = Array.from(
  { length: ROULETTE_SEGMENT_COUNT },
  (_, i) => {
    const prize = PRIZE_SECTORS.find((p) => p.at === i);
    if (prize) {
      return {
        label: prize.label,
        kind: prize.kind,
        amount: prize.amount,
        color: prize.color,
      };
    }
    return {
      label: "Nada",
      kind: "nada",
      amount: 0,
      color: i % 2 === 0 ? "#334155" : "#1e293b",
    };
  }
);

/** Mínimos para poder canjear un premio. */
export const ROULETTE_MIN = {
  robux: 80,
  diamantes: 100,
} as const;

/**
 * Probabilidad TOTAL de ganar un premio en cada giro (en %).
 * El resto (100 - este valor) es "Nada". El dibujo de la ruleta no
 * cambia: sólo cambia lo que sortea el servidor.
 * Para que sea aún más raro, baja este número (1 = 1%).
 */
export const ROULETTE_PRIZE_CHANCE = 2;

/** Cada cuántos giros se garantiza un regalo. */
export const ROULETTE_GIFT_EVERY = 250;

export type RouletteGiftOption = {
  kind: "robux" | "diamantes";
  amount: number;
  label: string;
};

/**
 * Regalo garantizado (se entrega en el giro 250, 500, 750...).
 * El servidor sortea SIEMPRE una sola de las dos opciones:
 * 400 Robux o 510 Diamantes (nunca las dos).
 */
export const ROULETTE_GIFT: {
  label: string;
  options: RouletteGiftOption[];
  color: string;
} = {
  label: "400 Robux o 510 Diamantes",
  options: [
    { kind: "robux", amount: 400, label: "🎁 400 Robux" },
    { kind: "diamantes", amount: 510, label: "🎁 510 Diamantes" },
  ],
  color: "#facc15",
};

/** Probabilidad real de cada premio (en %), según el sorteo del servidor. */
export const ROULETTE_ODDS: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  const prizeSectors = ROULETTE_SEGMENTS.filter((seg) => seg.kind !== "nada").length;
  const per = prizeSectors > 0 ? ROULETTE_PRIZE_CHANCE / prizeSectors : 0;
  for (const seg of ROULETTE_SEGMENTS) {
    if (seg.kind === "nada") continue;
    out[seg.label] = (out[seg.label] ?? 0) + per;
  }
  return out;
})();

/** Lista de premios de la ruleta con su probabilidad real (para la UI). */
export const ROULETTE_PRIZE_LIST: {
  label: string;
  kind: "robux" | "diamantes";
  amount: number;
  color: string;
  odds: number;
}[] = (() => {
  const prizeSectors = ROULETTE_SEGMENTS.filter((seg) => seg.kind !== "nada").length;
  const per = prizeSectors > 0 ? ROULETTE_PRIZE_CHANCE / prizeSectors : 0;
  const map = new Map<
    string,
    { label: string; kind: "robux" | "diamantes"; amount: number; color: string; odds: number }
  >();

  for (const seg of ROULETTE_SEGMENTS) {
    if (seg.kind === "nada") continue;
    const current = map.get(seg.label);
    if (current) {
      current.odds += per;
    } else {
      map.set(seg.label, {
        label: seg.label,
        kind: seg.kind,
        amount: seg.amount,
        color: seg.color,
        odds: per,
      });
    }
  }

  return [...map.values()].sort((a, b) => b.odds - a.odds || b.amount - a.amount);
})();

/** Probabilidad de que salga "Nada" (en %). */
export const ROULETTE_NOTHING_ODDS = 100 - ROULETTE_PRIZE_CHANCE;
