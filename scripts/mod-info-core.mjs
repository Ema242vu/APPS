/**
 * Información de mod/premium para las apps que publica el bot de Telegram.
 *
 * El mensaje del usuario se usa solo como pista: se limpia, se descartan
 * títulos, avisos y frases genéricas, y se completa con información
 * específica de la app o de su categoría. Así la ficha no queda con cosas
 * como "𝗠𝗢𝗗 𝗜𝗡𝗙𝗢:" ni con el nombre de la app como si fuera una función.
 */

const GENERIC_LINE_RE =
  /^(?:mod|mod info|info|informacion(?: del mod)?|detalles(?: del mod)?|caracteristicas|funciones(?: premium| del mod)?|beneficios|modificaciones|mod menu|menu mod|mod features|features|notas?|avisos?|importante|requisitos?)(?:\s*:.*)?$/i;

const METADATA_RE =
  /^(?:nombre|name|app|version|peso|tamano|size|categoria|category|link|enlace|links?|opcion|servidor|espejo|url|imagen|image|icono|descripcion|description|desarrollador|developer|autor|paquete|package|android|requisitos?|como descargar|tutorial|guia)\b/i;

const GENERIC_FEATURE_RE =
  /^(?:mod\s*?100% funcional|100% funcional|premium desbloqueado(?:\s+100% funcional)?|premium funciones pagas desbloqueadas|funciones pagas desbloqueadas|premium desbloqueado funciones pagas desbloqueadas|mod estable y fluido|estable y fluido|sin info de depuracion|sin informacion de depuracion|varios idiomas|multi ?idioma|multilenguaje|mod|premium|full|completo|actualizado|gratis|free)$/i;

const REQUIREMENT_RE =
  /^(?:necesita|requiere|requerira|solo para|solo funciona|no funciona sin|importante|aviso|nota)\b/i;

const NOTE_NOISE_RE =
  /^(?:este rara vez se actualiza|esta rara vez se actualiza|funcionara siempre|funciona siempre|probado|testeado|apto para|para mayores de 18|mayores de 18)\b/i;

const ACRONYMS = new Map([
  ["vpn", "VPN"],
  ["tv", "TV"],
  ["iptv", "IPTV"],
  ["gps", "GPS"],
  ["ia", "IA"],
  ["ai", "IA"],
  ["cpu", "CPU"],
  ["apk", "APK"],
  ["hd", "HD"],
  ["fhd", "FHD"],
  ["uhd", "UHD"],
  ["hdr", "HDR"],
  ["hdr10", "HDR10"],
  ["av1", "AV1"],
  ["hevc", "HEVC"],
  ["usb", "USB"],
  ["otg", "OTG"],
  ["midi", "MIDI"],
  ["aac", "AAC"],
  ["flac", "FLAC"],
  ["mp3", "MP3"],
  ["pdf", "PDF"],
  ["qr", "QR"],
  ["pin", "PIN"],
  ["id", "ID"],
  ["url", "URL"],
  ["dns", "DNS"],
  ["vip", "VIP"],
  ["pro", "Pro"],
  ["mod", "Mod"],
  ["premium", "Premium"],
  ["android", "Android"],
  ["microg", "MicroG"],
  ["youtube", "YouTube"],
  ["google", "Google"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["whatsapp", "WhatsApp"],
  ["netflix", "Netflix"],
  ["spotify", "Spotify"],
  ["dolby", "Dolby"],
  ["atmos", "Atmos"],
  ["chromecast", "Chromecast"],
  ["cast", "Cast"],
  ["wifi", "WiFi"],
  ["play", "Play"],
  ["store", "Store"],
  ["xuper", "Xuper"],
  ["capcut", "CapCut"],
  ["filmora", "Filmora"],
  ["lightroom", "Lightroom"],
  ["photoshop", "Photoshop"],
]);

const EXACT_REPLACEMENTS = new Map([
  ["dinero infinito", "Dinero infinito"],
  ["compras ilimitadas", "Compras ilimitadas"],
  ["cast activado", "Transmisión por Cast habilitada"],
  ["95 canales deportivos anadidos", "95 canales deportivos añadidos"],
  [
    "ahora no necesitas vpn si te encuentras en un pais restringido",
    "Funciona sin VPN en países con restricciones",
  ],
  [
    "no necesitas vpn si en tu pais esta bloqueado",
    "Funciona sin VPN en países donde la app está bloqueada",
  ],
  [
    "desbloqueado el catalogo de adultos",
    "Catálogo de contenido para adultos desbloqueado",
  ],
  [
    "todas las calidades de reproduccion activadas 480p 720 1080p",
    "Reproducción en 480p, 720p y 1080p",
  ],
  [
    "los precios se han reducido al limite 1 dolar por oro",
    "Precios reducidos al mínimo (1 USD por oro)",
  ],
  ["todos los autos estan abiertos", "Todos los autos desbloqueados"],
  [
    "al comprar oro y dolares, el precio no disminuye",
    "El oro y los dólares no disminuyen al comprarlos",
  ],
  ["la gasolina no disminuye", "La gasolina no disminuye"],
  ["envio gratis", "Envío gratis"],
]);

export function stripMarkdownLite(value) {
  return String(value ?? "")
    .replace(/[*_`~]/g, "")
    .replace(/^\s*[•●▪◦\-–—]+\s*/, "")
    .trim();
}

export function normalizeLoose(value) {
  return stripMarkdownLite(value)
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9%+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function removeEmojis(value) {
  return value.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, " ");
}

function smartSentenceCase(value) {
  const words = value.split(/\s+/).filter(Boolean);
  return words
    .map((word, index) => {
      const clean = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      const lower = clean.toLowerCase();
      const prefix = word.slice(0, word.indexOf(clean));
      const suffix = word.slice(word.indexOf(clean) + clean.length);
      if (!clean) return word;
      if (ACRONYMS.has(lower)) return `${prefix}${ACRONYMS.get(lower)}${suffix}`;
      if (/^\d/.test(clean)) return word;
      if (index === 0) return `${prefix}${lower.charAt(0).toUpperCase()}${lower.slice(1)}${suffix}`;
      return `${prefix}${lower}${suffix}`;
    })
    .join(" ");
}

/** Limpia una línea para mostrarla como función en la ficha. */
export function polishFeatureLine(raw) {
  let value = String(raw ?? "")
    .normalize("NFKC")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    .trim();
  value = removeEmojis(value);
  value = value.replace(/^[^\p{L}\p{N}]+/gu, "").replace(/[^\p{L}\p{N}%)]+$/gu, "");
  value = value.replace(/\s+/g, " ").trim();
  if (!value) return "";

  const plainNorm = normalizeLoose(value);
  if (EXACT_REPLACEMENTS.has(plainNorm)) return EXACT_REPLACEMENTS.get(plainNorm);

  const letters = value.match(/\p{L}/gu) || [];
  const upper = letters.filter((char) => char === char.toUpperCase() && char !== char.toLowerCase()).length;
  if (letters.length >= 4 && upper / letters.length >= 0.7) {
    value = smartSentenceCase(value);
  } else {
    value = value.charAt(0).toUpperCase() + value.slice(1);
  }

  value = value
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/[.;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isJunkFeature(raw, title, description) {
  const norm = normalizeLoose(raw);
  if (!norm || norm.length < 3) return true;

  const plain = stripMarkdownLite(String(raw).normalize("NFKC")).replace(/^[^\p{L}\p{N}]+/u, "").trim();
  if (!plain) return true;

  if (plain.length > 115) return true;
  if (/https?:\/\//i.test(plain)) return true;
  if (GENERIC_LINE_RE.test(norm.replace(/[.:]+$/g, ""))) return true;
  if (GENERIC_FEATURE_RE.test(norm)) return true;
  if (METADATA_RE.test(norm)) return true;
  if (REQUIREMENT_RE.test(norm)) return true;
  if (NOTE_NOISE_RE.test(norm)) return true;
  if (/^(?:mod|premium|funciones?|info|informacion)\b.*\b(?:100% funcional|desbloquead[oa]s?)$/.test(norm)) return true;
  if (
    /\b(?:necesitas?|requiere?)\s+(?:microg|vpn|root|cuenta)\b/i.test(norm) &&
    !/\bno\s+(?:necesitas?|requiere?)\b/i.test(norm)
  ) {
    return true;
  }
  if (/^(?:apk|obb|archivo|archivos|peso|tamano)\b/.test(norm)) return true;

  const normTitle = normalizeLoose(title || "");
  if (normTitle) {
    if (norm === normTitle) return true;
    if (norm === `${normTitle} juego` || norm === `${normTitle} app`) return true;
    if (norm.startsWith(`${normTitle} `) && norm.length <= normTitle.length + 16) return true;
  }
  const normDesc = normalizeLoose(description || "");
  if (normDesc && norm === normDesc) return true;

  if (/^[a-z ]{2,45}\s+v?\d+(?:\s+\d+)+$/i.test(norm)) return true;
  if (/^[^\p{L}]+$/u.test(plain)) return true;

  return false;
}

/**
 * Saca pistas de mod del texto original de Telegram. No copia encabezados,
 * nombre, versión ni frases genéricas; solo devuelve características reales.
 */
export function extractModHints(text, { title = "", description = "" } = {}) {
  if (typeof text !== "string" || !text.trim()) return [];

  const rawLines = text.replace(/\r/g, "").split("\n");
  const hints = [];
  let inModSection = false;

  for (const rawLine of rawLines) {
    const base = rawLine.trim();
    if (!base) continue;

    const plain = stripMarkdownLite(base.normalize("NFKC")).replace(/^[^\p{L}\p{N}]+/u, "").trim();
    const norm = normalizeLoose(plain);
    if (!norm) continue;

    const isModHeader = /^(?:mod info|mod menu|menu mod|modificaciones|mod features|info(?: del mod)?|informacion(?: del mod)?|detalles(?: del mod)?)\b/.test(norm);
    if (isModHeader && /[:：]?/.test(base)) {
      /* Un encabezado puede traer la función en la misma línea: "MOD: ...". */
      const afterColon = stripMarkdownLite(base.replace(/^[^:：]*[:：]\s*/, ""));
      inModSection = true;
      if (afterColon && afterColon !== base) {
        const polished = polishFeatureLine(afterColon);
        if (polished && !isJunkFeature(afterColon, title, description)) hints.push(polished);
      }
      continue;
    }

    if (/^(?:descripcion|description|como descargar|tutorial|guia|notas?|avisos?|requisitos?|instrucciones?)\b/i.test(norm)) {
      inModSection = false;
      continue;
    }
    if (/^https?:\/\//i.test(plain) || /como\s+descargar|tutorial|guia/i.test(norm)) {
      inModSection = false;
      continue;
    }

    const looksLikeBullet = /^[•●▪◦✅✔️✦⭐💎🔥📌\-–—*]/u.test(base);
    const looksLikeFeatureWord =
      /\b(?:premium|desbloquead|sin anuncios|anuncios eliminados|ilimitad|infinit|dinero|monedas|gemas|vidas|compras|calidad|4k|hd|1080p|720p|480p|descargas?|offline|microg|vpn|cast|canales|autos|gasolina|filtros|pinceles|capas|exportar|exportacion|funciones|herramientas|contenido|catalogo|episodios|animes?|dramas?|peliculas?|series?|musica|sin restricciones|sin marca de agua)\b/i.test(norm);

    if (!inModSection && !looksLikeBullet && !looksLikeFeatureWord) continue;
    if (inModSection && METADATA_RE.test(norm)) continue;
    if (isJunkFeature(base, title, description)) continue;

    const polished = polishFeatureLine(base);
    if (polished && !isJunkFeature(polished, title, description)) hints.push(polished);
  }

  return [...new Set(hints)];
}

const STOP_WORDS = new Set([
  "de", "del", "la", "el", "los", "las", "y", "o", "a", "en", "con", "sin", "para", "por", "un", "una",
  "todas", "todos", "todo", "mas", "muy", "su", "sus", "que", "se", "al", "lo", "como", "desde",
]);

function tokenSet(value) {
  return new Set(
    normalizeLoose(value)
      .split(" ")
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word)),
  );
}

function conceptSet(value) {
  const n = normalizeLoose(value);
  const concepts = new Set();
  if (/\b(?:sin anuncios|anuncios eliminados|sin publicidad|publicidad eliminada)\b/.test(n)) {
    concepts.add("sin_anuncios");
  }
  if (
    /\bpremium\b.*\bdesbloquead/.test(n) ||
    /\bfunciones\b.*\b(?:de pago|pagas|premium)\b.*\bactiv/.test(n) ||
    /\btodas las funciones de pago activas\b/.test(n)
  ) {
    concepts.add("premium_desbloqueado");
  }
  if (/\bmarcas? de agua\b/.test(n)) concepts.add("sin_marca_agua");
  if (/\bsegundo plano\b/.test(n)) concepts.add("segundo_plano");
  if (/\bpicture in picture\b/.test(n)) concepts.add("picture_in_picture");
  if (/\bdescargas?\b.*\b(?:offline|sin conexion)\b/.test(n)) concepts.add("descargas_offline");
  return concepts;
}

function isSimilarFeature(a, b, useConcepts = true) {
  const na = normalizeLoose(a);
  const nb = normalizeLoose(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (useConcepts) {
    const ca = conceptSet(a);
    for (const concept of conceptSet(b)) {
      if (ca.has(concept)) return true;
    }
  }
  if (na.includes(nb) || nb.includes(na)) {
    const shorter = Math.min(na.length, nb.length);
    const longer = Math.max(na.length, nb.length);
    if (shorter >= 10 && shorter / longer >= 0.55) return true;
  }
  const ta = tokenSet(a);
  const tb = tokenSet(b);
  if (ta.size === 0 || tb.size === 0) return false;
  let shared = 0;
  for (const token of ta) if (tb.has(token)) shared++;
  return shared / Math.min(ta.size, tb.size) >= 0.72 && shared >= 2;
}

function uniqueFeatures(...lists) {
  const result = [];
  for (const list of lists) {
    for (const raw of list || []) {
      const polished = polishFeatureLine(raw);
      if (!polished) continue;
      if (result.some((existing) => isSimilarFeature(existing, polished, false))) continue;
      result.push(polished);
    }
  }
  return result;
}

function inferTopics({ name = "", category = "", description = "", longDescription = "", text = "" }) {
  const title = normalizeLoose(name);
  const source = normalizeLoose(`${name} ${category} ${description} ${longDescription} ${text}`);
  const combined = `${title} ${source}`;
  const topics = [];

  if (/microg|vanced|micro g/.test(combined)) return ["microg"];
  if (/\b(?:guitarra?|piano|teclado musical|bateria|instrumentos?|lecciones? de musica|aprender musica|simply guitar|perfect piano)\b/.test(combined)) {
    topics.push("music_learn");
  }
  if (/\b(?:fl studio|daw|produccion musical|sintetizador|mezclador|beat maker|crear musica|estudio de musica)\b/.test(combined)) {
    topics.push("music_produce");
  }
  if (/\b(?:pintar|dibuj|ibispaint|pinceles?|capas|ilustracion|manga|comic)\b/.test(combined)) {
    topics.push("draw");
  }
  if (/\b(?:editor de fotos?|editar fotos?|lightroom|photoshop|pixlr|photoroom|retoque|fotografia|pixelcut)\b/.test(combined)) {
    topics.push("photo_editor");
  }
  if (/\b(?:editor de video|editar video|edicion de video|capcut|filmora|kinemaster|alight motion|inshot|vlog)\b/.test(combined)) {
    topics.push("video_editor");
  }
  if (/\b(?:stickers?|sticker\.?ly|pegatinas?)\b/.test(combined)) topics.push("stickers");
  if (/\b(?:traductor|traducir|translate|traduccion)\b/.test(combined)) topics.push("translate");
  if (/\b(?:vpn|proxy|privacidad|seguridad|antivirus|proton)\b/.test(combined)) topics.push("vpn");
  if (/\b(?:gimnasio|gym|workout|fitness|entrenamiento|ejercicio|dieta|salud)\b/.test(combined)) topics.push("fitness");
  if (/\b(?:inteligencia artificial|busqueda con ia|asistente|chatbot|gpt|buscador|seekee|flamiai|generar imagenes)\b/.test(combined)) topics.push("ai");
  if (/\b(?:launcher|fondos de pantalla|wallpaper|temas|iconos|personalizar pantalla)\b/.test(combined)) topics.push("customize");
  if (/\b(?:tv en vivo|canales|tele|television|iptv|peliculas?|series?|dramas? cortos?|dramabox|dramawave|netshort|anime|streaming|movie|netflix|video club|cine)\b/.test(combined)) topics.push("video_stream");
  if (/\b(?:musica|music|spotify|youtube music|canciones?|podcast|radio|reproductor de audio|audio)\b/.test(combined)) topics.push("music_stream");
  if (/\b(?:juego|juegos|game|gaming|racing|carreras?|shooter|accion|aventura|rpg|mundo abierto|deportes?|futbol|chess|ajedrez|ajedrez|resident evil|war drone|robots?)\b/.test(combined)) topics.push("game");
  if (/\b(?:launcher|personalizacion)\b/.test(combined)) topics.push("customize");
  if (/^social$/i.test(category) || /\b(?:red social|chat|mensajeria|comunidad|citas|dating)\b/.test(combined)) topics.push("social");
  if (/^educacion$/i.test(category) || /\b(?:curso|aprender|estudiar|lecciones?|idiomas?|educacion)\b/.test(combined)) topics.push("education");
  if (/^\+18$/i.test(category) || /\b(?:adultos?|\+18|xxx|hentai|erotico|nsfw)\b/.test(combined)) topics.push("adult");
  if (/^roms$/i.test(category) || /^add-ons minecraft$/i.test(category) || /\b(?:rom|emulador|mcpack|addon|mod de minecraft)\b/.test(combined)) {
    topics.push("rom_addon");
  }

  if (topics.length === 0) {
    const cat = normalizeLoose(category);
    if (cat === "juegos") topics.push("game");
    else if (cat === "musica") topics.push("music_stream");
    else if (cat === "video") topics.push("video_stream");
    else if (cat === "social") topics.push("social");
    else if (cat === "educacion") topics.push("education");
    else if (cat === "+18") topics.push("adult");
    else if (cat === "roms" || cat === "add-ons minecraft") topics.push("rom_addon");
    else topics.push("tool");
  }
  return topics;
}

const TOPIC_TEMPLATES = {
  microg: {
    premium: [],
    mods: [
      "Alternativa ligera a los servicios de Google",
      "Compatible con YouTube Vanced, ReVanced y apps modificadas",
      "Sin rastreo publicitario ni servicios innecesarios",
      "Menor consumo de batería y recursos",
      "Compatible con inicio de sesión y sincronización de apps",
      "Código abierto y sin anuncios",
    ],
    hasPremiumSection: false,
  },
  video_stream: {
    premium: [
      "Catálogo completo de películas, series y contenido exclusivo",
      "Reproducción en alta calidad HD o 4K",
      "Sin anuncios ni interrupciones",
      "Descargas para ver sin conexión",
      "Compatible con Android, TV y TV Box",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Acceso completo al catálogo sin restricciones",
      "Máxima calidad de reproducción habilitada",
      "Descargas offline disponibles",
    ],
  },
  video_editor: {
    premium: [
      "Todas las herramientas Pro y efectos desbloqueados",
      "Exportación sin marca de agua en alta calidad",
      "Plantillas, filtros y transiciones exclusivas",
      "Sin anuncios ni límites de exportación",
      "Funciones avanzadas de edición e IA",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Marca de agua eliminada",
      "Todos los efectos, plantillas y recursos Pro activos",
      "Exportación en alta calidad sin restricciones",
    ],
  },
  photo_editor: {
    premium: [
      "Herramientas de edición profesional desbloqueadas",
      "Filtros, efectos y ajustes avanzados",
      "Exportación en alta calidad sin marcas",
      "Sin anuncios ni límites de edición",
      "Funciones con IA y retoque avanzado",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Herramientas Pro y efectos exclusivos activos",
      "Exportación en alta calidad sin restricciones",
      "Sin marcas de agua ni bloqueos",
    ],
  },
  draw: {
    premium: [
      "Pinceles y herramientas de dibujo profesionales desbloqueados",
      "Capas ilimitadas y filtros avanzados",
      "Sin anuncios mientras dibujas",
      "Recursos y materiales Premium disponibles",
      "Exportación en alta calidad",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Todos los pinceles, filtros y recursos Premium activos",
      "Capas y herramientas de dibujo sin restricciones",
      "Exportación en alta calidad sin marcas",
    ],
  },
  music_stream: {
    premium: [
      "Música sin anuncios",
      "Reproducción en segundo plano",
      "Descargas offline ilimitadas",
      "Calidad de audio superior",
      "Saltos ilimitados de canciones",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Reproducción en segundo plano activa",
      "Descargas offline ilimitadas",
      "Calidad de audio alta y saltos ilimitados",
    ],
  },
  music_learn: {
    premium: [
      "Lecciones y ejercicios interactivos para todos los niveles",
      "Catálogo completo de canciones y partituras",
      "Seguimiento de progreso personalizado",
      "Sin anuncios ni límites de práctica",
      "Funciones de aprendizaje Premium desbloqueadas",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Todas las lecciones y canciones disponibles",
      "Práctica y ejercicios sin restricciones",
      "Todas las funciones de pago activas",
    ],
  },
  music_produce: {
    premium: [
      "Todas las herramientas de producción musical desbloqueadas",
      "Sintetizadores, sampler y efectos Premium",
      "Exportación en alta calidad sin límites",
      "Biblioteca completa de sonidos y complementos",
      "Sin anuncios ni bloqueos de prueba",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Todos los complementos y funciones de pago activas",
      "Exportación y guardado sin restricciones",
      "Sin límites de pistas ni bloqueos de prueba",
    ],
  },
  game: {
    premium: [
      "Todos los niveles y modos desbloqueados",
      "Personajes, armas y vehículos exclusivos",
      "Recursos y recompensas Premium",
      "Sin anuncios ni interrupciones",
      "Acceso completo al contenido del juego",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Compras y recursos desbloqueados",
      "Contenido y niveles sin restricciones",
      "Mod estable y funcional",
    ],
  },
  vpn: {
    premium: [
      "Servidores rápidos y seguros en múltiples países",
      "Sin límites de datos ni velocidad",
      "Cifrado de tráfico y protección de privacidad",
      "Sin registros ni anuncios",
      "Acceso a contenido y streaming sin restricciones",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Todos los servidores y ubicaciones disponibles",
      "Velocidad y datos ilimitados",
      "Funciones de privacidad y protección activas",
    ],
  },
  fitness: {
    premium: [
      "Planes de entrenamiento personalizados",
      "Seguimiento detallado de progreso y rendimiento",
      "Estadísticas y gráficos avanzados",
      "Catálogo completo de ejercicios y rutinas",
      "Sin anuncios ni límites de registro",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Planes y análisis avanzados habilitados",
      "Registros de entrenamiento sin límites",
      "Todas las funciones de pago activas",
    ],
  },
  ai: {
    premium: [
      "Respuestas y búsquedas avanzadas con inteligencia artificial",
      "Generación de imágenes y contenido con IA",
      "Acceso ilimitado a todas las herramientas",
      "Sin anuncios ni límites de consultas",
      "Procesamiento rápido y respuestas detalladas",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Consultas y herramientas de IA sin límites",
      "Generación de contenido habilitada sin restricciones",
      "Todas las funciones de pago activas",
    ],
  },
  customize: {
    premium: [
      "Personalización completa de la pantalla de inicio",
      "Temas, iconos y fondos exclusivos",
      "Fondos en alta calidad y animados",
      "Sin anuncios ni límites de personalización",
      "Funciones Premium desbloqueadas",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Todos los temas, iconos y fondos disponibles",
      "Personalización sin restricciones",
      "Todas las funciones de pago activas",
    ],
  },
  translate: {
    premium: [
      "Traducción instantánea sobre cualquier aplicación",
      "Reconocimiento de texto y voz en varios idiomas",
      "Sin anuncios ni límites de traducción",
      "Historial y copia rápida de textos",
      "Funciones Premium completas desbloqueadas",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Traducciones ilimitadas en pantalla",
      "Todos los idiomas y funciones de pago activos",
      "Sin límites de uso ni ventanas emergentes",
    ],
  },
  stickers: {
    premium: [
      "Creación ilimitada de stickers para WhatsApp",
      "Recorte de fondos, textos y efectos avanzados",
      "Acceso completo al catálogo de paquetes",
      "Stickers animados en alta calidad",
      "Sin anuncios ni marcas de agua",
    ],
    mods: [
      "Plus desbloqueado",
      "Anuncios eliminados",
      "Creación y descarga de stickers sin límites",
      "Herramientas de edición Premium activas",
      "Acceso completo al catálogo exclusivo",
      "Sin marcas de agua ni restricciones",
    ],
  },
  social: {
    premium: [
      "Sin anuncios ni publicidad invasiva",
      "Descarga de fotos, videos e historias",
      "Funciones exclusivas desbloqueadas",
      "Sin restricciones de región",
      "Personalización total de la experiencia",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Funciones exclusivas habilitadas",
      "Descargas sin marca de agua",
      "Sin restricciones de uso",
    ],
  },
  education: {
    premium: [
      "Todas las lecciones y contenidos desbloqueados",
      "Sin anuncios entre lecciones",
      "Práctica y exámenes ilimitados",
      "Seguimiento de progreso personalizado",
      "Acceso completo a funciones Premium",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Todas las lecciones y contenidos disponibles",
      "Práctica ilimitada sin restricciones",
      "Todas las funciones de pago activas",
    ],
  },
  adult: {
    premium: [
      "Contenido completo desbloqueado",
      "Sin anuncios ni interrupciones",
      "Todas las escenas y funciones disponibles",
      "Acceso sin límites de nivel o espera",
      "Experiencia completa para mayores de 18 años",
    ],
    mods: [
      "Contenido completo desbloqueado",
      "Anuncios eliminados",
      "Todas las funciones y escenas disponibles",
      "Sin restricciones de progreso",
      "Mod estable y funcional",
    ],
  },
  rom_addon: {
    premium: [],
    mods: [
      "Contenido completo del mod o ROM disponible",
      "Instalación sencilla y guía incluida",
      "Sin anuncios ni bloqueos",
      "Compatible con emuladores o versiones indicadas",
      "Recursos y funciones desbloqueadas",
    ],
  },
  tool: {
    premium: [
      "Todas las funciones Premium desbloqueadas",
      "Sin anuncios ni publicidad invasiva",
      "Sin límites de uso",
      "Herramientas y opciones avanzadas disponibles",
      "Resultados y exportación en alta calidad",
    ],
    mods: [
      "Premium desbloqueado",
      "Anuncios eliminados",
      "Todas las funciones de pago activas",
      "Sin restricciones de uso",
      "Mod estable y funcional",
    ],
  },
};

/**
 * Genera listas limpias y específicas para premiumFeatures y modFeatures.
 * Usa un perfil curado de la app (PROFILES) o plantillas por tipo de app,
 * y añade solo las pistas concretas útiles del mensaje del usuario.
 */
export function buildFeatureSet(input, profiles = {}) {
  const {
    slug = "",
    name = "",
    category = "",
    description = "",
    longDescription = "",
    text = "",
    previousModFeatures = [],
    previousPremiumFeatures = [],
    hintText = "",
  } = input || {};

  const profile = profiles[slug];
  const topics = inferTopics({ name, category, description, longDescription, text });
  const primary = profile || null;

  let premium = primary?.premium;
  let mods = primary?.mods;
  let hasPremiumSection = primary?.hasPremiumSection;

  if (!primary) {
    const template = TOPIC_TEMPLATES[topics[0]] || TOPIC_TEMPLATES.tool;
    premium = template.premium;
    mods = template.mods;
    hasPremiumSection = template.hasPremiumSection;
  }

  const hints = [];
  if (text) {
    hints.push(...extractModHints(text, { title: name, description }));
  }
  if (hintText) {
    hints.push(...extractModHints(hintText, { title: name, description }));
  }
  if (!primary) {
    hints.push(...(previousModFeatures || []), ...(previousPremiumFeatures || []));
  }

  let finalPremium = uniqueFeatures(premium || []);
  let finalMods = uniqueFeatures(mods || []);

  /* Si actualizamos una app sin perfil curado que ya tenía funciones
     premium personalizadas, conservarlas antes de completar con la
     plantilla de su categoría. */
  if (!primary && Array.isArray(previousPremiumFeatures) && previousPremiumFeatures.length > 0) {
    const previousGood = previousPremiumFeatures
      .map((line) => polishFeatureLine(line))
      .filter((line) => line && !isJunkFeature(line, name, description));
    if (previousGood.length > 0) {
      finalPremium = uniqueFeatures(previousGood, finalPremium).slice(0, 8);
    }
  }

  /* Añade al mod solo pistas concretas que no estén ya cubiertas. */
  const extraMods = [];
  for (const raw of hints) {
    const polished = polishFeatureLine(raw);
    if (!polished || isJunkFeature(polished, name, description)) continue;
    if (finalMods.some((existing) => isSimilarFeature(existing, polished))) continue;
    if (finalPremium.some((existing) => isSimilarFeature(existing, polished))) continue;
    if (extraMods.some((existing) => isSimilarFeature(existing, polished))) continue;
    extraMods.push(polished);
  }
  if (extraMods.length > 0) {
    /* Si es una app nueva sin perfil, pon primero las funciones concretas. */
    finalMods = primary ? [...finalMods, ...extraMods].slice(0, 8) : uniqueFeatures(extraMods, finalMods);
  }

  if (!hasPremiumSection && finalPremium.length === 0) hasPremiumSection = false;
  if (typeof hasPremiumSection !== "boolean") hasPremiumSection = finalPremium.length > 0;
  if (finalPremium.length === 0) hasPremiumSection = false;

  if (finalMods.length === 0) {
    finalMods = uniqueFeatures(TOPIC_TEMPLATES.tool.mods);
  }

  return {
    premiumFeatures: finalPremium,
    modFeatures: finalMods,
    hasPremiumSection,
  };
}
