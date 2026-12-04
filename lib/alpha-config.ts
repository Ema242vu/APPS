/* ============================================================
   Configuración del link de alpha (alpharede.com).

   El administrador coloca la subpágina /codigos como destino de
   los links de alpha. Cada link muestra los anuncios y después
   redirige a /codigos, donde el usuario recibe 1 código. Hay dos
   métodos:

   - Normal: links de ALPHA_LINKS → 2 puntos.
   - Especial: SOLO los links de ALPHA_LINKS_BONUS → 3 puntos,
     con un 40% de probabilidad de dar 4 puntos.

   La ruleta usa los links normales: si el pase es de la ruleta,
   /codigos manda al usuario a /ruleta para que reciba allí su
   código de giro.

   Valores configurables (Cloudflare → Settings → Variables):
     ALPHA_LINKS        → varios links de alpha separados por comas
                          (cada visita usa uno distinto: reparte el
                          tráfico entre las campañas de alpha)
     ALPHA_LINKS_BONUS  → SOLO los links del método especial
                          (3 puntos, 40% de 4). No se mezclan con
                          los normales.
     ALPHA_LINK         → un único link (si no se define ALPHA_LINKS)
     ALPHA_DOMAIN       → dominio de alpha (para validar el Referer)

   También se pueden definir en wrangler.toml / wrangler.jsonc.
   ============================================================ */

/**
 * Links de alpha por defecto del método normal (todos llevan al
 * mismo apartado: /codigos). El usuario va al que toca cada vez,
 * así que el tráfico se reparte entre las campañas.
 */
const FALLBACK_ALPHA_LINKS = [
  "https://alpharede.com/V3HKM3x372t",
  "https://alpharede.com/CXzJcQsiSI8",
  "https://alpharede.com/mUeiKiTZoy1",
  "https://alpharede.com/oAmniC0f97u",
  "https://alpharede.com/CPKX3z99TUM",
];

/**
 * Links del método especial: **solo estos cuatro**, ninguno más.
 * Cada código que salga de aquí vale 3 puntos, con un 40% de
 * probabilidad de valer 4.
 */
const FALLBACK_ALPHA_LINKS_BONUS = [
  "https://alpharede.com/D7BT5RAKIES",
  "https://alpharede.com/IZf5bKnklnH",
  "https://alpharede.com/yPQW9arglAK",
  "https://alpharede.com/HJ2KQUMaVbR",
];

const FALLBACK_ALPHA_LINK = "https://alpharede.com/545PJix1p3B";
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
 * Link de alpha al que se manda al usuario para ver los anuncios
 * del **método normal** (2 puntos). Si hay varios configurados, se
 * elige uno al azar en cada visita (así el tráfico se reparte entre
 * las campañas de alpha).
 *
 * Lo usan los códigos normales del ranking y la ruleta: los dos
 * sistemas funcionan igual (ver anuncios → recibir el código).
 */
export function getAlphaLink(): string {
  const links = getAlphaLinks();
  const link = links[Math.floor(Math.random() * links.length)];
  return link || FALLBACK_ALPHA_LINK;
}

/**
 * Links del método especial: SOLO los 4 de ALPHA_LINKS_BONUS.
 * Si la variable no está definida, se usan los 4 de respaldo.
 */
export function getBonusAlphaLinks(): string[] {
  const env = process.env as Record<string, string | undefined>;

  const list = (env.ALPHA_LINKS_BONUS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (list.length > 0) return list;
  return [...FALLBACK_ALPHA_LINKS_BONUS];
}

/**
 * Link aleatorio del método especial: 3 puntos, con un 40% de
 * probabilidad de dar 4. Nunca usa los links normales.
 */
export function getBonusAlphaLink(): string {
  const links = getBonusAlphaLinks();
  const link = links[Math.floor(Math.random() * links.length)];
  return link || FALLBACK_ALPHA_LINKS_BONUS[0];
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
