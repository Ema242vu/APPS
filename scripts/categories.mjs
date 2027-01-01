/**
 * Normaliza las categorías que llegan por Telegram.
 *
 * - Detecta errores de ortografía y variantes contra las categorías conocidas
 *   (incluidas las que ya existen en data/telegram-apps.json).
 * - Si la categoría es realmente nueva, le da un nombre limpio, con tildes y
 *   mayúsculas correctas, para que se lea y entienda mejor en la web.
 */

export const BASE_CATEGORIES = [
  "Video",
  "Música",
  "Social",
  "Herramientas",
  "Educación",
  "Juegos",
  "+18",
  "ROMS",
  "Add-ons Minecraft",
];

const LEGACY_CATEGORIES = ["Foto/Video"];

/* Sinónimos que deben seguir apuntando a las categorías base de la web. */
const BASE_ALIASES_RAW = {
  Video: [
    "video",
    "videos",
    "cine",
    "pelicula",
    "peliculas",
    "series",
    "serie",
    "streaming",
    "stream",
    "tv",
    "television",
    "anime",
    "documental",
    "documentales",
    "video on demand",
    "foto",
    "fotos",
    "fotografia",
    "edicion de video",
    "editor de video",
  ],
  Música: [
    "musica",
    "music",
    "audio",
    "podcast",
    "podcasts",
    "radio",
    "reproductor de musica",
    "spotify",
    "mp3",
  ],
  Social: [
    "social",
    "red social",
    "redes sociales",
    "comunicacion",
    "chat",
    "mensajeria",
    "citas",
    "dating",
  ],
  Herramientas: [
    "herramienta",
    "herramientas",
    "tool",
    "tools",
    "utilidad",
    "utilidades",
    "productividad",
    "oficina",
    "fitness",
    "gym",
    "salud",
    "seguridad",
    "vpn",
    "diseno",
    "viaje",
    "viajes",
    "turismo",
    "ia",
    "inteligencia artificial",
    "editor",
    "editores",
    "personalizacion",
    "temas",
    "fondos de pantalla",
    "fondo de pantalla",
  ],
  Educación: [
    "educacion",
    "educativo",
    "educativa",
    "cursos",
    "curso",
    "aprendizaje",
    "aprender",
    "idiomas",
    "idioma",
    "escuela",
    "universidad",
    "libros",
    "libro",
    "lectura",
    "ebook",
    "ebooks",
    "diccionario",
    "matematicas",
  ],
  Juegos: [
    "juego",
    "juegos",
    "game",
    "games",
    "gaming",
    "videojuego",
    "videojuegos",
    "video game",
    "video games",
  ],
  "+18": [
    "+18",
    "18+",
    "18",
    "adulto",
    "adultos",
    "xxx",
    "porno",
    "pornografia",
    "erotico",
    "hentai",
    "nsfw",
  ],
  ROMS: [
    "rom",
    "roms",
    "emulador",
    "emuladores",
    "emulacion",
    "emulator",
    "emulators",
    "consola",
    "consolas",
  ],
  "Add-ons Minecraft": [
    "add-on",
    "add-ons",
    "addon",
    "addons",
    "add on",
    "add ons",
    "add-ons minecraft",
    "addons minecraft",
    "add ons minecraft",
    "minecraft",
    "mcpe",
    "mcpack",
    "mcaddon",
  ],
  "Foto/Video": [
    "foto/video",
    "foto y video",
    "fotos y videos",
    "fotografia y video",
  ],
};

/*
 * Categorías nuevas habituales. Si el admin escribe una variante o un error
 * de ortografía, se usa el nombre corregido y legible de esta lista.
 */
const CATEGORY_LIBRARY_RAW = [
  {
    display: "Launchers",
    aliases: [
      "launcher",
      "launchers",
      "lanzador",
      "lanzadores",
      "launcher de android",
      "launchers de android",
    ],
  },
  {
    display: "Comida y bebida",
    aliases: [
      "comida",
      "comidas",
      "bebida",
      "bebidas",
      "comida y bebida",
      "comidas y bebidas",
      "cocina",
      "receta",
      "recetas",
      "recetas de cocina",
      "restaurante",
      "restaurantes",
      "delivery",
      "food",
    ],
  },
  {
    display: "Moda",
    aliases: ["moda", "ropa", "fashion", "tienda de ropa"],
  },
  {
    display: "Mascotas",
    aliases: ["mascota", "mascotas", "animales", "perros", "gatos", "pet", "pets"],
  },
  {
    display: "Deportes",
    aliases: ["deporte", "deportes", "futbol", "sports"],
  },
  {
    display: "Noticias",
    aliases: ["noticia", "noticias", "news", "periodico"],
  },
  {
    display: "Compras",
    aliases: ["compra", "compras", "shopping", "tienda", "ecommerce"],
  },
  {
    display: "Estilo de vida",
    aliases: ["estilo de vida", "lifestyle"],
  },
  {
    display: "Criptomonedas",
    aliases: ["criptomoneda", "criptomonedas", "cripto", "criptos", "bitcoin", "blockchain"],
  },
  {
    display: "Tecnología",
    aliases: ["tecnologia", "tecnologias", "tech"],
  },
  {
    display: "Finanzas",
    aliases: ["finanza", "finanzas", "finanzas personales", "economia", "banca", "inversiones"],
  },
  {
    display: "Hogar",
    aliases: ["hogar", "casa", "decoracion"],
  },
  {
    display: "Belleza",
    aliases: ["belleza", "maquillaje", "cuidado personal"],
  },
  {
    display: "Automóviles",
    aliases: ["automovil", "automoviles", "coche", "coches", "auto", "autos", "carros"],
  },
  {
    display: "Familia",
    aliases: ["familia", "bebes", "embarazo"],
  },
  {
    display: "Ciencia",
    aliases: ["ciencia", "cientifico"],
  },
  {
    display: "Religión",
    aliases: ["religion", "fe", "biblia"],
  },
];

/* Palabras que suelen aparecer en categorías nuevas, con su escritura correcta. */
const WORD_FIXES_RAW = {
  aplicacion: "aplicación",
  aplicaciones: "aplicaciones",
  edicion: "edición",
  diseno: "diseño",
  fotografia: "fotografía",
  tecnologia: "tecnología",
  tecnologias: "tecnologías",
  informacion: "información",
  comunicacion: "comunicación",
  produccion: "producción",
  creacion: "creación",
  educacion: "educación",
  musica: "música",
  camara: "cámara",
  camaras: "cámaras",
  imagen: "imagen",
  imagenes: "imágenes",
  pelicula: "película",
  peliculas: "películas",
  television: "televisión",
  economia: "economía",
  religion: "religión",
  automovil: "automóvil",
  automoviles: "automóviles",
  bebes: "bebés",
  movil: "móvil",
  moviles: "móviles",
  videojuego: "videojuego",
  videojuegos: "videojuegos",
  inteligencia: "inteligencia",
  artificial: "artificial",
  finanzas: "finanzas",
  finanza: "finanza",
  personalizacion: "personalización",
  mensajeria: "mensajería",
  privacidad: "privacidad",
  seguridad: "seguridad",
  productividad: "productividad",
  entretenimiento: "entretenimiento",
  alimentacion: "alimentación",
  salud: "salud",
  bienestar: "bienestar",
  deporte: "deporte",
  deportes: "deportes",
  viaje: "viaje",
  viajes: "viajes",
  turismo: "turismo",
  cocina: "cocina",
  receta: "receta",
  recetas: "recetas",
  restaurante: "restaurante",
  restaurantes: "restaurantes",
  comida: "comida",
  comidas: "comidas",
  bebida: "bebida",
  bebidas: "bebidas",
  moda: "moda",
  ropa: "ropa",
  belleza: "belleza",
  maquillaje: "maquillaje",
  hogar: "hogar",
  casa: "casa",
  decoracion: "decoración",
  mascota: "mascota",
  mascotas: "mascotas",
  animales: "animales",
  perros: "perros",
  gatos: "gatos",
  compras: "compras",
  compra: "compra",
  tienda: "tienda",
  noticias: "noticias",
  noticia: "noticia",
  periodico: "periódico",
  libros: "libros",
  libro: "libro",
  lectura: "lectura",
  cursos: "cursos",
  curso: "curso",
  aprendizaje: "aprendizaje",
  idiomas: "idiomas",
  idioma: "idioma",
  ciencia: "ciencia",
  criptomonedas: "criptomonedas",
  criptomoneda: "criptomoneda",
  cripto: "cripto",
  bitcoin: "bitcoin",
  banca: "banca",
  inversiones: "inversiones",
  negocios: "negocios",
  familia: "familia",
  embarazo: "embarazo",
  estilo: "estilo",
  vida: "vida",
  ocio: "ocio",
  trabajo: "trabajo",
  oficina: "oficina",
  herramientas: "herramientas",
  herramienta: "herramienta",
  utilidades: "utilidades",
  utilidad: "utilidad",
  redes: "redes",
  sociales: "sociales",
  chat: "chat",
  citas: "citas",
  saludable: "saludable",
  coches: "coches",
  coche: "coche",
  autos: "autos",
  carros: "carros",
  relojes: "relojes",
  reloj: "reloj",
  biblia: "biblia",
  cientifico: "científico",
  arte: "arte",
  creatividad: "creatividad",
  ejercicio: "ejercicio",
  ejercicios: "ejercicios",
  entrenamiento: "entrenamiento",
  consultas: "consultas",
  medicina: "medicina",
  "add-ons": "add-ons",
  minecraft: "Minecraft",
};

const PROPER_WORDS = new Map([
  ["minecraft", "Minecraft"],
  ["android", "Android"],
  ["youtube", "YouTube"],
  ["whatsapp", "WhatsApp"],
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["facebook", "Facebook"],
  ["google", "Google"],
  ["apple", "Apple"],
  ["windows", "Windows"],
  ["roblox", "Roblox"],
  ["spotify", "Spotify"],
  ["netflix", "Netflix"],
  ["chatgpt", "ChatGPT"],
  ["ia", "IA"],
  ["ai", "IA"],
  ["vpn", "VPN"],
  ["tv", "TV"],
  ["iptv", "IPTV"],
  ["android tv", "Android TV"],
  ["pc", "PC"],
  ["pdf", "PDF"],
]);

const CONNECTORS = new Set([
  "a",
  "al",
  "con",
  "de",
  "del",
  "desde",
  "e",
  "el",
  "en",
  "entre",
  "hasta",
  "la",
  "las",
  "los",
  "o",
  "para",
  "por",
  "segun",
  "sin",
  "sobre",
  "u",
  "y",
]);

const SEMANTIC_RULES = [
  [/\+?\b18\b\+?|\b(?:adult|xxx|porn|erotic|hentai|nsfw|sexo)\w*/, "+18"],
  [/\b(?:videojuegos?|juegos?|games?|gaming)\b/, "Juegos"],
  [/\b(?:roms?|emulador(?:es)?|emulator(?:s)?)\b/, "ROMS"],
  [/\b(?:minecraft|add-?ons?|mcpe|mcpack|mcaddon)\b/, "Add-ons Minecraft"],
  [/\b(?:video|videos|stream|peliculas?|series?|cine|tv|television|documentales?|anime|foto|fotos|fotografia|edicion de video)\b/, "Video"],
  [/\b(?:musica|music|audio|mp3|spotify|podcast|radio)\b/, "Música"],
  [/\b(?:educacion|educativo|curso|aprender|escuela|idioma|libros?|lectura)\b/, "Educación"],
  [/\b(?:social|chat|mensajeria|comunidad|citas)\b/, "Social"],
  [/\b(?:herramientas?|tools?|utilidad(?:es)?|productividad|oficina|fitness|gym|salud|seguridad|diseno|viajes?|turismo|ia|inteligencia artificial|personalizacion)\b/, "Herramientas"],
];

function fold(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function comparisonKey(value) {
  return fold(value)
    .replace(/&/g, " y ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanCategoryRaw(raw) {
  let value = String(raw ?? "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();
  value = value.replace(/^[^\p{L}\p{N}+]+/u, "").replace(/[^\p{L}\p{N}+]+$/u, "").trim();
  value = value.replace(/^[«"']+|[»"']+$/g, "").trim();
  /* "Categoría: Apps de finanzas" o "Aplicaciones de cocina" → concepto. */
  value = value.replace(/^(?:categor[ií]a|secci[oó]n|apartado)\s+(?:de\s+)?/i, "");
  value = value.replace(/^(?:apps?|aplicaciones?)\s+(?:de|para)\s+/i, "");
  value = value
    .replace(/[._]+/g, " ")
    .replace(/\s*\/\s*/g, " y ")
    .replace(/\s*&\s*/g, " y ")
    .replace(/\s+/g, " ")
    .trim();
  return value;
}

function wordSingularVariants(key) {
  const variants = new Set([key]);
  const words = key.split(" ");
  const noS = words
    .map((word) => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word))
    .join(" ");
  const noEs = words
    .map((word) => (word.length > 4 && word.endsWith("es") ? word.slice(0, -2) : word))
    .join(" ");
  variants.add(noS);
  variants.add(noEs);
  return [...variants].filter(Boolean);
}

function addAlias(map, key, display) {
  const normalized = comparisonKey(key);
  if (!normalized || map.has(normalized)) return;
  map.set(normalized, display);
}

function buildBaseAliasMap() {
  const map = new Map();
  for (const category of BASE_CATEGORIES) addAlias(map, category, category);
  for (const category of LEGACY_CATEGORIES) addAlias(map, category, category);
  for (const [display, aliases] of Object.entries(BASE_ALIASES_RAW)) {
    addAlias(map, display, display);
    for (const alias of aliases) addAlias(map, alias, display);
  }
  return map;
}

function buildLibraryAliasMap() {
  const map = new Map();
  for (const entry of CATEGORY_LIBRARY_RAW) {
    addAlias(map, entry.display, entry.display);
    for (const alias of entry.aliases) addAlias(map, alias, entry.display);
  }
  return map;
}

const BASE_ALIAS_MAP = buildBaseAliasMap();
const LIBRARY_ALIAS_MAP = buildLibraryAliasMap();
const BASE_FUZZY_CANDIDATES = [...BASE_ALIAS_MAP.entries()].flatMap(([key, display]) =>
  wordSingularVariants(key).map((variant) => ({ key: variant, display })),
);
const LIBRARY_FUZZY_CANDIDATES = [...LIBRARY_ALIAS_MAP.entries()].flatMap(([key, display]) =>
  wordSingularVariants(key).map((variant) => ({ key: variant, display })),
);

function buildCustomAliasMap(existingCategories) {
  const map = new Map();
  const baseKeys = new Set(
    [...BASE_CATEGORIES, ...LEGACY_CATEGORIES].map((category) => comparisonKey(category)),
  );
  for (const raw of existingCategories || []) {
    const display = String(raw ?? "").trim();
    if (!display) continue;
    const key = comparisonKey(display);
    if (!key || baseKeys.has(key) || BASE_ALIAS_MAP.has(key)) continue;
    addAlias(map, display, display);
  }
  return map;
}

/** Distancia de edición OSA (incluye intercambio de letras vecinas). */
export function editDistance(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const matrix = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) matrix[i][0] = i;
  for (let j = 0; j <= n; j++) matrix[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        value = Math.min(value, matrix[i - 2][j - 2] + 1);
      }
      matrix[i][j] = value;
    }
  }
  return matrix[m][n];
}

function fuzzyMatch(key, candidates) {
  const compactLength = key.replace(/\s+/g, "").length;
  if (compactLength <= 3) return null;
  const maxDistance = compactLength <= 6 ? 1 : 2;
  let best = null;
  for (const candidate of candidates) {
    const candidateCompact = candidate.key.replace(/\s+/g, "");
    if (Math.abs(candidateCompact.length - compactLength) > maxDistance + 1) continue;
    const distance = editDistance(key, candidate.key);
    if (distance > maxDistance) continue;
    if (!best || distance < best.distance) {
      best = { ...candidate, distance };
    }
  }
  return best;
}

function mapBySemanticRule(key) {
  for (const [pattern, category] of SEMANTIC_RULES) {
    if (pattern.test(key)) return category;
  }
  return "";
}

function capitalizeFirst(value) {
  if (!value) return value;
  return value.charAt(0).toLocaleUpperCase("es") + value.slice(1);
}

function correctWord(token) {
  const folded = fold(token).replace(/[^a-z0-9-]/g, "");
  if (!folded) return { word: token, corrected: false };

  if (folded.includes("-")) {
    let corrected = false;
    const parts = folded.split("-").map((part) => {
      const result = correctWord(part);
      if (result.corrected) corrected = true;
      return result.word;
    });
    return { word: parts.join("-"), corrected };
  }

  if (WORD_FIXES_RAW[folded]) {
    return { word: WORD_FIXES_RAW[folded], corrected: false };
  }

  const vocabulary = Object.keys(WORD_FIXES_RAW);
  if (folded.length >= 5) {
    const maxDistance = folded.length >= 10 ? 2 : 1;
    let best = null;
    for (const candidate of vocabulary) {
      const distance = editDistance(folded, candidate);
      if (distance > maxDistance) continue;
      if (!best || distance < best.distance) best = { candidate, distance };
    }
    if (best) {
      const fixed = WORD_FIXES_RAW[best.candidate];
      return { word: fixed, corrected: fixed !== token.toLowerCase() };
    }
  }

  return { word: folded, corrected: false };
}

/** Da formato legible a una categoría nueva y corrige tildes/errores comunes. */
function improveNewCategoryName(raw) {
  let cleaned = cleanCategoryRaw(raw).replace(/\s+/g, " ").trim();
  if (!cleaned) return { display: "", corrected: false };

  const tokens = cleaned.split(" ").filter(Boolean);
  let corrected = false;
  const fixedTokens = tokens.map((token) => {
    const cleanedToken = token.replace(/\.+$/g, "");
    const result = correctWord(cleanedToken);
    if (result.corrected) corrected = true;
    return result.word;
  });

  for (let i = 0; i < fixedTokens.length; i++) {
    const token = fixedTokens[i];
    const folded = fold(token);
    if (PROPER_WORDS.has(folded)) {
      fixedTokens[i] = PROPER_WORDS.get(folded);
      continue;
    }
    if (i === 0) {
      fixedTokens[i] = capitalizeFirst(token.toLowerCase());
      continue;
    }
    if (CONNECTORS.has(folded)) {
      fixedTokens[i] = folded;
      continue;
    }
    fixedTokens[i] = token.toLowerCase();
  }

  let display = fixedTokens.join(" ").replace(/\s+/g, " ").trim();
  if (display.length > 40) {
    const shortened = display.slice(0, 40);
    const lastSpace = shortened.lastIndexOf(" ");
    display = (lastSpace >= 20 ? shortened.slice(0, lastSpace) : shortened).trim();
  }
  return { display, corrected };
}

/**
 * Devuelve la categoría corregida y metadatos sobre qué pasó.
 * @param {string} raw
 * @param {{ existingCategories?: string[] }} [options]
 */
export function resolveCategoryInfo(raw, options = {}) {
  const cleaned = cleanCategoryRaw(raw);
  if (!cleaned) {
    return { category: "", corrected: false, typo: false, isNew: false, reason: "empty" };
  }
  const key = comparisonKey(cleaned);
  if (!key) {
    return { category: "", corrected: false, typo: false, isNew: false, reason: "empty" };
  }
  const existingCategories = options.existingCategories || [];

  const baseExact = BASE_ALIAS_MAP.get(key);
  if (baseExact) {
    return {
      category: baseExact,
      corrected: key !== comparisonKey(baseExact),
      typo: false,
      isNew: false,
      reason: "base",
    };
  }

  const customMap = buildCustomAliasMap(existingCategories);
  const customExact = customMap.get(key);
  if (customExact) {
    return {
      category: customExact,
      corrected: key !== comparisonKey(customExact),
      typo: false,
      isNew: false,
      reason: "existing-custom",
    };
  }

  const libraryExact = LIBRARY_ALIAS_MAP.get(key);
  if (libraryExact) {
    return {
      category: libraryExact,
      corrected: key !== comparisonKey(libraryExact),
      typo: false,
      isNew: false,
      reason: "library",
    };
  }

  const baseFuzzy = fuzzyMatch(key, BASE_FUZZY_CANDIDATES);
  if (baseFuzzy) {
    return {
      category: baseFuzzy.display,
      corrected: true,
      typo: true,
      isNew: false,
      reason: "typo-base",
    };
  }

  const customCandidates = [...customMap.entries()].flatMap(([candidateKey, display]) =>
    wordSingularVariants(candidateKey).map((variant) => ({ key: variant, display })),
  );
  const customFuzzy = fuzzyMatch(key, customCandidates);
  if (customFuzzy) {
    return {
      category: customFuzzy.display,
      corrected: true,
      typo: true,
      isNew: false,
      reason: "typo-custom",
    };
  }

  const libraryFuzzy = fuzzyMatch(key, LIBRARY_FUZZY_CANDIDATES);
  if (libraryFuzzy) {
    return {
      category: libraryFuzzy.display,
      corrected: true,
      typo: true,
      isNew: false,
      reason: "typo-library",
    };
  }

  const semantic = mapBySemanticRule(key);
  if (semantic) {
    return {
      category: semantic,
      corrected: key !== comparisonKey(semantic),
      typo: false,
      isNew: false,
      reason: "semantic",
    };
  }

  const improved = improveNewCategoryName(cleaned);
  return {
    category: improved.display || capitalizedFallback(cleaned),
    corrected: improved.display !== cleaned,
    typo: improved.corrected,
    isNew: true,
    reason: "new",
  };
}

function capitalizedFallback(value) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed ? capitalizeFirst(trimmed) : "";
}

/** Devuelve directamente el nombre final de la categoría. */
export function resolveCategory(raw, options = {}) {
  return resolveCategoryInfo(raw, options).category;
}

/** Lista de categorías nuevas conocidas que el bot puede sugerir. */
export function suggestedCategoryNames() {
  return CATEGORY_LIBRARY_RAW.map((entry) => entry.display);
}
