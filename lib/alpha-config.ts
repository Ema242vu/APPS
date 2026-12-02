/* ============================================================
   Configuración del link de alpha (alpharede.com).

   El administrador coloca la subpágina /codigos como destino de
   un link de alpha. Ese link muestra los anuncios y después
   redirige a /codigos, donde el usuario recibe 1 código y 2
   puntos para el ranking.

   Valores configurables (Cloudflare Pages → Settings → Variables):
     ALPHA_LINKS   → varios links de alpha separados por comas
                     (cada visita usa uno distinto: reparte el
                     tráfico entre las campañas de alpha)
     ALPHA_LINK    → un único link (si no se define ALPHA_LINKS)
     ALPHA_DOMAIN  → dominio de alpha (para validar el Referer)

   También se pueden definir en wrangler.toml / wrangler.jsonc.
   ============================================================ */

/**
 * Links de alpha por defecto (todos llevan al mismo apartado: /codigos).
 * El usuario va al que toca cada vez, así que el tráfico se reparte
 * entre las campañas.
 */
const FALLBACK_ALPHA_LINKS = [
  "https://alpharede.com/V3HKM3x372t",
  "https://alpharede.com/CXzJcQsiSI8",
  "https://alpharede.com/mUeiKiTZoy1",
  "https://alpharede.com/oAmniC0f97u",
  "https://alpharede.com/CPKX3z99TUM",
];

const FALLBACK_ALPHA_LINK = "https://alpharede.com/545PJix1p3B";
const FALLBACK_ROULETTE_ALPHA_LINK = "https://alpharede.com/KEBwaMt0Ys5";
const FALLBACK_ALPHA_DOMAIN = "alpharede.com";

/**
 * Todos los links de alpha configurados (ALPHA_LINKS).
 * Si no hay lista, se usa ALPHA_LINK; y si tampoco hay, los de
 * por defecto.
 */
export function getAlphaLinks(): string[] {
  const env = process.env as Record<string, string | undefined>;

  const list = (env.ALPHA_LINKS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (list.length > 0) return list;

  const single = (env.ALPHA_LINK || "").trim();
  if (single) return [single];

  return [...FALLBACK_ALPHA_LINKS];
}

/**
 * Link de alpha al que se manda al usuario para ver los anuncios.
 * Si hay varios configurados, se elige uno al azar en cada visita
 * (así el tráfico se reparte entre las campañas de alpha).
 */
export function getAlphaLink(): string {
  const links = getAlphaLinks();
  const link = links[Math.floor(Math.random() * links.length)];
  return link || FALLBACK_ALPHA_LINK;
}

/**
 * Link de alpha de la ruleta de premios.
 * Si no se define ROULETTE_ALPHA_LINK se usa el de /codigos.
 */
export function getRouletteAlphaLink(): string {
  const env = process.env as Record<string, string | undefined>;
  const link = (env.ROULETTE_ALPHA_LINK || "").trim();
  return link || FALLBACK_ROULETTE_ALPHA_LINK;
}

/** Dominio de alpha: se usa para validar el Referer de entrada. */
export function getAlphaDomain(): string {
  const env = process.env as Record<string, string | undefined>;
  const domain = (env.ALPHA_DOMAIN || "").trim();
  return (domain || FALLBACK_ALPHA_DOMAIN).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
}

/**
 * ¿El Referer viene de alpha? (el usuario ya vio los anuncios).
 *
 * NOTA: la vía del referer está **desactivada** (sólo cuenta el botón
 * oficial + los 30 segundos en alpha). Se queda por si hay que reactivarla.
 */
export function isAlphaReferer(referer: string | null | undefined): boolean {
  if (!referer) return false;
  const domain = getAlphaDomain().toLowerCase();
  return referer.toLowerCase().includes(domain);
}
