/* ============================================================
   Configuración del link de alpha (alpharede.com).

   El administrador coloca la subpágina /codigos como destino de
   un link de alpha. Ese link muestra los anuncios y después
   redirige a /codigos, donde el usuario recibe 1 código y 2
   puntos para el ranking.

   Valores configurables (Cloudflare Pages → Settings → Variables):
     ALPHA_LINK    → link completo de alpha que lleva a /codigos
     ALPHA_DOMAIN  → dominio de alpha (para validar el Referer)

   También se pueden definir en wrangler.toml / wrangler.jsonc.
   ============================================================ */

const FALLBACK_ALPHA_LINK = "https://alpharede.com/545PJix1p3B";
const FALLBACK_ROULETTE_ALPHA_LINK = "https://alpharede.com/KEBwaMt0Ys5";
const FALLBACK_ALPHA_DOMAIN = "alpharede.com";

/** Link de alpha al que se manda al usuario para ver los anuncios. */
export function getAlphaLink(): string {
  const env = process.env as Record<string, string | undefined>;
  const link = (env.ALPHA_LINK || "").trim();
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
