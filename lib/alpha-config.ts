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
  "https://alpharede.com/VHZktDr7pP4",
  "https://alpharede.com/oVGkM8LAFxz",
  "https://alpharede.com/1y59ag2pPmw",
  "https://alpharede.com/0iTRq1C6hTf",
  "https://alpharede.com/gUBR52w9ksE",
  "https://alpharede.com/XXiPSfL3C0v",
];

/**
 * Links del método especial. Solo se aceptan links que también estén
 * en ALPHA_LINKS, para que únicamente los links permitidos den puntos.
 */
const FALLBACK_ALPHA_LINKS_BONUS = [...FALLBACK_ALPHA_LINKS];

const FALLBACK_ALPHA_LINK = FALLBACK_ALPHA_LINKS[0];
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
 * Links del método especial. Se filtran para que solo puedan ser
 * links permitidos de ALPHA_LINKS (los mismos que dan puntos).
 * Si la variable no está definida o no queda ninguno permitido, se
 * usan los links normales permitidos.
 */
export function getBonusAlphaLinks(): string[] {
  const env = process.env as Record<string, string | undefined>;
  const allowed = new Set(getAlphaLinks());

  const list = (env.ALPHA_LINKS_BONUS || "")
    .split(",")
    .map((s) => s.trim())
    .filter((link) => link && allowed.has(link));

  if (list.length > 0) return list;
  return getAlphaLinks();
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
 */
export function isAlphaReferer(referer: string | null | undefined): boolean {
  if (!referer) return false;
  const domain = getAlphaDomain().toLowerCase();
  return referer.toLowerCase().includes(domain);
}

/**
 * ¿El Referer viene de uno de los links de alpha permitidos?
 *
 * Solo se aceptan los links configurados en ALPHA_LINKS (los seis
 * links activos del ranking). Si el navegador recorta el Referer y
 * solo manda el dominio (https://alpharede.com/), se acepta porque
 * no hay forma de saber el link exacto; si manda la ruta, tiene que
 * coincidir con uno de los links permitidos.
 */
export function isAllowedAlphaReferer(referer: string | null | undefined): boolean {
  if (!referer) return false;

  try {
    const url = new URL(referer);
    const domain = getAlphaDomain().toLowerCase();
    const host = url.hostname.toLowerCase();
    if (host !== domain && !host.endsWith(`.${domain}`)) return false;

    const normalizePath = (value: string) => value.replace(/\/+$/, "") || "";
    const path = normalizePath(url.pathname);
    if (!path) return true;

    return getAlphaLinks().some((link) => {
      try {
        return normalizePath(new URL(link).pathname) === path;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}
