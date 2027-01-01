#!/usr/bin/env node
/**
 * Bot de Telegram para PERSONS-COMUNITY.
 *
 * Escucha mensajes del chat autorizado, interpreta el mensaje de una app
 * (actualización o nueva), actualiza data/telegram-apps.json, valida que
 * TypeScript compile, hace commit y sube el cambio a GitHub (git push).
 *
 * Uso:
 *   npm run bot
 *
 * Variables necesarias en .env.local:
 *   TELEGRAM_BOT_TOKEN=...
 *   TELEGRAM_CHAT_ID=...   (tu chat con el bot; usa /id para obtenerlo)
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import * as esbuild from "esbuild";
import { PROFILES, buildFeatureSet } from "./mod-info.mjs";
import { BASE_CATEGORIES, resolveCategoryInfo } from "./categories.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_FILE = path.join(ROOT, "data", "telegram-apps.json");
const STATE_FILE = path.join(ROOT, ".telegram-state.json");
const LOCK_FILE = path.join(ROOT, ".telegram-bot.pid");
const APP_FILE = path.join(ROOT, "lib", "apps.ts");
const DEFAULT_ICON = "https://i.postimg.cc/QdBk2k5q/13.jpg";

const CATEGORY_STYLES = {
  Video: { emoji: "🎬", glow: "rgba(244, 114, 182, 0.4)", border: "rgba(244, 114, 182, 0.6)", text: "#f9a8d4" },
  "Foto/Video": { emoji: "📷", glow: "rgba(56, 189, 248, 0.4)", border: "rgba(56, 189, 248, 0.6)", text: "#7dd3fc" },
  Música: { emoji: "🎵", glow: "rgba(167, 139, 250, 0.4)", border: "rgba(167, 139, 250, 0.6)", text: "#c4b5fd" },
  Social: { emoji: "💬", glow: "rgba(96, 165, 250, 0.4)", border: "rgba(96, 165, 250, 0.6)", text: "#93c5fd" },
  Herramientas: { emoji: "🔧", glow: "rgba(52, 211, 153, 0.4)", border: "rgba(52, 211, 153, 0.6)", text: "#6ee7b7" },
  Educación: { emoji: "📚", glow: "rgba(250, 204, 21, 0.4)", border: "rgba(250, 204, 21, 0.6)", text: "#fde047" },
  Juegos: { emoji: "🎮", glow: "rgba(249, 115, 22, 0.4)", border: "rgba(249, 115, 22, 0.6)", text: "#fdba74" },
  "+18": { emoji: "🔞", glow: "rgba(239, 68, 68, 0.4)", border: "rgba(239, 68, 68, 0.6)", text: "#fca5a5" },
  ROMS: { emoji: "💾", glow: "rgba(20, 184, 166, 0.4)", border: "rgba(20, 184, 166, 0.6)", text: "#5eead4" },
  "Add-ons Minecraft": { emoji: "🧱", glow: "rgba(132, 204, 22, 0.4)", border: "rgba(132, 204, 22, 0.6)", text: "#bef264" },
  Launchers: { emoji: "🚀", glow: "rgba(129, 140, 248, 0.4)", border: "rgba(129, 140, 248, 0.6)", text: "#a5b4fc" },
};

const CUSTOM_CATEGORY_STYLE_HINTS = [
  { pattern: /launcher|lanzador|personaliz|tema|fondo/i, emoji: "🚀", glow: "rgba(129, 140, 248, 0.4)", border: "rgba(129, 140, 248, 0.6)", text: "#a5b4fc" },
  { pattern: /comida|cocina|bebida|restaurante|receta/i, emoji: "🍽️", glow: "rgba(251, 146, 60, 0.4)", border: "rgba(251, 146, 60, 0.6)", text: "#fdba74" },
  { pattern: /moda|belleza|ropa|maquillaje/i, emoji: "👕", glow: "rgba(244, 114, 182, 0.4)", border: "rgba(244, 114, 182, 0.6)", text: "#f9a8d4" },
  { pattern: /mascota|animal|perro|gato/i, emoji: "🐾", glow: "rgba(250, 204, 21, 0.4)", border: "rgba(250, 204, 21, 0.6)", text: "#fde047" },
  { pattern: /deporte|fitness|gym|salud|bienestar/i, emoji: "⚽", glow: "rgba(74, 222, 128, 0.4)", border: "rgba(74, 222, 128, 0.6)", text: "#86efac" },
  { pattern: /finanza|cripto|banco|invers|negocio/i, emoji: "💰", glow: "rgba(34, 197, 94, 0.4)", border: "rgba(34, 197, 94, 0.6)", text: "#4ade80" },
  { pattern: /viaje|turismo/i, emoji: "✈️", glow: "rgba(56, 189, 248, 0.4)", border: "rgba(56, 189, 248, 0.6)", text: "#7dd3fc" },
  { pattern: /noticia|periodico/i, emoji: "📰", glow: "rgba(148, 163, 184, 0.4)", border: "rgba(148, 163, 184, 0.6)", text: "#cbd5e1" },
  { pattern: /compra|tienda/i, emoji: "🛒", glow: "rgba(251, 191, 36, 0.4)", border: "rgba(251, 191, 36, 0.6)", text: "#fbbf24" },
  { pattern: /tecnologia|ciencia|ia|software/i, emoji: "💻", glow: "rgba(96, 165, 250, 0.4)", border: "rgba(96, 165, 250, 0.6)", text: "#93c5fd" },
  { pattern: /familia|bebe|hogar|casa/i, emoji: "🏠", glow: "rgba(251, 113, 133, 0.4)", border: "rgba(251, 113, 133, 0.6)", text: "#fda4af" },
];

function getCategoryStyle(category) {
  const exact = CATEGORY_STYLES[category];
  if (exact) return exact;
  const hint = CUSTOM_CATEGORY_STYLE_HINTS.find((item) => item.pattern.test(category));
  if (hint) {
    return { emoji: hint.emoji, glow: hint.glow, border: hint.border, text: hint.text };
  }
  const palette = [
    CATEGORY_STYLES.Video,
    CATEGORY_STYLES["Foto/Video"],
    CATEGORY_STYLES.Música,
    CATEGORY_STYLES.Social,
    CATEGORY_STYLES.Herramientas,
    CATEGORY_STYLES.Educación,
    CATEGORY_STYLES.Juegos,
  ];
  let hash = 0;
  for (const char of category) hash = (hash * 31 + char.codePointAt(0)) | 0;
  return palette[Math.abs(hash) % palette.length];
}

const HELP_TEXT = `🤖 Bot de PERSONS-COMUNITY

Envíame el mensaje de una app (nueva o actualización). Puedes pegar el formato de siempre o usar esta plantilla:

Nombre: Mi App Premium
Versión: 1.2.3
Peso: 45 MB
Categoría: Video
Link: https://...
Imagen: https://...
Descripción: Texto corto opcional

También entiendo mensajes con emojis tipo "*✅Mi App*", "VERSIÓN:", "PESO:", "Link 1:", "Imagen:".

Si el nombre coincide con una app existente, la actualizo. Si no existe, la agrego como nueva y la pongo arriba en "Últimas actualizaciones".
Si escribes Categoría: X, corrijo errores de ortografía y uso la categoría existente más parecida. Si es una categoría nueva, le doy un nombre limpio y legible y la muestro en su propio apartado de la web. Si no pones Categoría, la detecto automáticamente según el nombre y el texto.
Si una app ya existe y el mensaje trae una Imagen nueva, reemplazo la imagen anterior por esa.
La información de mod/premium se limpia y se completa automáticamente con datos específicos de la app y su categoría, aunque el mensaje solo diga "Premium desbloqueado".

Comandos:
/estado — estado del bot
/apps — apps agregadas por el bot
/borrar slug — quitar una app agregada/actualizada por el bot
/push — subir a GitHub cambios pendientes
/id — ver tu chat ID`;

/* ============================================================
   Utilidades generales
   ============================================================ */

function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(ROOT, name);
    if (!fs.existsSync(file)) continue;
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[match[1]]) process.env[match[1]] = value;
    }
  }
}

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return structuredClone(fallback);
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return structuredClone(fallback);
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

function readStore() {
  const data = readJson(DATA_FILE, { apps: [], recentOrder: [] });
  return {
    apps: Array.isArray(data.apps) ? data.apps : [],
    recentOrder: Array.isArray(data.recentOrder) ? data.recentOrder : [],
  };
}

function readState() {
  const data = readJson(STATE_FILE, { offset: 0 });
  return { offset: Number.isFinite(data.offset) ? data.offset : 0 };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function run(command, args) {
  try {
    const stdout = execFileSync(command, args, {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { ok: true, stdout: stdout.trim(), stderr: "" };
  } catch (error) {
    return {
      ok: false,
      stdout: typeof error.stdout === "string" ? error.stdout.trim() : "",
      stderr:
        (typeof error.stderr === "string" && error.stderr.trim()) ||
        error.message ||
        "Error ejecutando el comando",
    };
  }
}

/* ============================================================
   Telegram API
   ============================================================ */

async function telegramApi(config, method, payload, timeoutMs = 20000) {
  const response = await fetch(`https://api.telegram.org/bot${config.token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await response.json().catch(() => null);
  if (!json || !json.ok) {
    throw new Error(json?.description || `Telegram ${method} respondió ${response.status}`);
  }
  return json.result;
}

const sentMessageKeys = new Set();

async function reply(config, chatId, text) {
  try {
    const sent = await telegramApi(config, "sendMessage", {
      chat_id: chatId,
      text: text.slice(0, 4000),
      disable_web_page_preview: true,
    });
    if (sent && typeof sent.message_id === "number") {
      sentMessageKeys.add(`${chatId}:${sent.message_id}`);
      if (sentMessageKeys.size > 500) {
        sentMessageKeys.delete(sentMessageKeys.values().next().value);
      }
    }
  } catch (error) {
    console.error("No se pudo responder por Telegram:", error.message);
  }
}

/**
 * getUpdates no funciona si el bot tiene un webhook activado. Lo quitamos
 * antes de empezar a hacer long polling.
 */
async function deleteWebhook(config) {
  try {
    await telegramApi(config, "deleteWebhook", { drop_pending_updates: false });
    return true;
  } catch (error) {
    console.warn("No se pudo eliminar el webhook de Telegram:", error.message);
    return false;
  }
}

/* ============================================================
   Lectura del catálogo actual (para detectar apps existentes)
   ============================================================ */

export async function loadCurrentApps() {
  const outfile = path.join(os.tmpdir(), `persons-apps-${process.pid}-${Date.now()}.cjs`);
  try {
    await esbuild.build({
      entryPoints: [APP_FILE],
      bundle: true,
      platform: "node",
      format: "cjs",
      outfile,
      logLevel: "silent",
    });
    const require = createRequire(import.meta.url);
    try {
      delete require.cache[require.resolve(outfile)];
    } catch {
      /* nada */
    }
    const loaded = require(outfile);
    return Array.isArray(loaded.apps) ? loaded.apps : [];
  } finally {
    try {
      fs.unlinkSync(outfile);
    } catch {
      /* nada */
    }
  }
}

/* ============================================================
   Parseo del mensaje de Telegram
   ============================================================ */

function stripMarkdown(value) {
  return value
    .replace(/\*\*?/g, "")
    .replace(/__?/g, "")
    .replace(/`/g, "")
    .replace(/~~/g, "")
    .replace(/^\s*[•●\-–—]+\s*/, "")
    .trim();
}

function normalizeText(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function slugify(value) {
  return normalizeText(value)
    .replace(/\+/g, " plus ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function compactName(value) {
  return normalizeText(value)
    .replace(/\b(premium|vip|mod|pro|plus|apk|gratis|free|actualizado|actualizada)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Igual que compactName pero sin espacios: "ibis Paint X" = "ibisPaint X". */
function squashName(value) {
  return compactName(value).replace(/\s+/g, "");
}

function extractUrls(text) {
  return [...text.matchAll(/https?:\/\/[^\s<>"'`]+/gi)].map((match) => match[0].replace(/[),.;]+$/g, ""));
}

/**
 * Telegram puede esconder una URL detrás de una palabra (entidad text_link):
 * por ejemplo la palabra "Link 1" con hyperlink. En message.text solo aparece
 * "Link 1", no la URL. Aquí añadimos las URLs ocultas al final del texto para
 * que el parser las pueda leer.
 */
export function expandMessageLinks(message) {
  const raw =
    typeof message?.text === "string"
      ? message.text
      : typeof message?.caption === "string"
        ? message.caption
        : "";
  if (!raw) return raw;

  const entities = Array.isArray(message?.entities)
    ? message.entities
    : Array.isArray(message?.caption_entities)
      ? message.caption_entities
      : [];
  const extras = [];
  for (const entity of entities) {
    if (entity?.type !== "text_link" || typeof entity.url !== "string" || !entity.url) continue;
    const label = raw.slice(entity.offset, entity.offset + entity.length).replace(/\s+/g, " ").trim();
    extras.push(label ? `${label}: ${entity.url}` : entity.url);
  }

  /* Botonera: enlaces de botones inline (Link 1, Link 2, Descargar...). */
  const rows = message?.reply_markup?.inline_keyboard;
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      for (const button of row) {
        const url = typeof button?.url === "string" ? button.url.trim() : "";
        if (!url) continue;
        const label =
          typeof button?.text === "string" ? button.text.replace(/\s+/g, " ").trim() : "";
        const isDownloadButton =
          !label ||
          /\b(?:link|enlace|opci[oó]n|descarg\w*|download|servidor|espejo|mirror|url|bajar|obtener|instalar|apk)\b/i.test(
            label,
          );
        if (!isDownloadButton) continue;
        extras.push(label ? `${label}: ${url}` : url);
      }
    }
  }

  if (extras.length === 0) return raw;
  return `${raw}\n\n${[...new Set(extras)].join("\n")}`;
}

function isImageUrl(url) {
  return (
    /(postimg\.cc|imgur\.com|ibb\.co|supabase\.co\/storage|images\.unsplash|image\.tmdb|cdn\.)/i.test(url) ||
    /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url)
  );
}

function isIgnoredUrl(url) {
  return /(t\.me\/|telegram\.org|whatsapp\.com\/channel|chat\.whatsapp\.com|wa\.me\/|omg10\.com|uplcm\.com|ardance\.org|monetag\.com|persons-apps\.netlify\.app|apps-peach-two\.vercel\.app)/i.test(
    url,
  );
}

/** Devuelve la URL de la línea siguiente solo si es una URL sola (sin etiqueta). */
function nextLineBareUrl(lines, index) {
  const next = lines[index + 1];
  if (!next) return "";
  const plain = plainKeyLine(next);
  if (!/^https?:\/\//i.test(plain)) return "";
  return extractUrls(next)[0] || "";
}

/** URLs de líneas tipo "Cómo descargar con link 1: ..." (guías/tutoriales). */
function extractGuideUrls(lines) {
  const urls = [];
  for (let i = 0; i < lines.length; i++) {
    const plain = plainKeyLine(lines[i]);
    if (!/(?:c[oó]mo\s+descargar|tutorial|gu[ií]a)/i.test(plain)) continue;
    const sameLine = extractUrls(lines[i]);
    if (sameLine.length > 0) {
      urls.push(...sameLine);
      continue;
    }
    const nextUrl = nextLineBareUrl(lines, i);
    if (nextUrl) urls.push(nextUrl);
  }
  return [...new Set(urls)];
}

function plainKeyLine(line) {
  return stripMarkdown(line).replace(/^[^\p{L}\p{N}]+/u, "").trim();
}

function findLineValue(lines, regex) {
  for (const line of lines) {
    const plain = plainKeyLine(line);
    const match = plain.match(regex);
    if (match && match[1]) return match[1].trim();
  }
  return "";
}

function findUrlNearLabel(lines, labels) {
  for (let i = 0; i < lines.length; i++) {
    const plain = stripMarkdown(lines[i]);
    if (!labels.some((label) => label.test(plain))) continue;

    const sameLine = extractUrls(lines[i])[0];
    if (sameLine) return sameLine;

    const nextUrl = nextLineBareUrl(lines, i);
    if (nextUrl) return nextUrl;
  }
  return "";
}

function isDownloadCandidate(url) {
  if (!url || isImageUrl(url) || isIgnoredUrl(url)) return false;
  try {
    const parsed = new URL(url);
    const labels = parsed.hostname.split(".");
    return labels.length >= 2 && labels.every((label) => label.length > 0);
  } catch {
    return false;
  }
}

/**
 * Busca etiquetas numeradas: "Link 1", "Link 2", "Enlace 1", "Opción 2",
 * incluso si vienen en cursiva/negrita (_Link 1_, *Link 2*) o con emojis.
 * Devuelve un Map número → URL.
 */
function extractNumberedLinks(lines) {
  const links = new Map();
  const labelPattern = /\b(?:link|enlace|servidor|espejo)\s*([1-9])\b/i;
  const optionPattern = /\bopci[oó]n\s*([1-9])\b/i;

  for (let i = 0; i < lines.length; i++) {
    const plain = plainKeyLine(lines[i]);
    if (/(?:c[oó]mo\s+descargar|tutorial|gu[ií]a)/i.test(plain)) continue;
    const match = plain.match(labelPattern) || plain.match(optionPattern);
    if (!match) continue;

    const number = Number(match[1]);
    if (links.has(number)) continue;

    let url = extractUrls(lines[i]).find(isDownloadCandidate) || "";
    if (!url) {
      const nextUrl = nextLineBareUrl(lines, i);
      if (isDownloadCandidate(nextUrl)) url = nextUrl;
    }

    if (url) links.set(number, url);
  }

  return links;
}

function cleanAppName(line) {
  let value = stripMarkdown(line).replace(/^[^\p{L}\p{N}]+/u, "").trim();
  value = value.replace(
    /^(actualizaci[oó]n|actualizacion|update)\b\s*(?:de\s*)?[:\-–—]?\s*/i,
    "",
  );
  value = value.replace(/^(nueva app|nuevo|nueva)\s*[:\-–—]\s*/i, "");
  value = value.replace(/^app\s*[:\-–—]\s*/i, "");
  value = value.replace(/\s*[|–—]\s*(v?\d.*|actualizaci[oó]n.*)$/i, "");
  value = value.replace(/\s+v?\d+(?:\.\d+)+.*$/i, "");
  value = value.replace(/\s*\([^)]*\)\s*$/g, "");
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Quita URLs, enlaces de descarga y líneas de guía para que no confundan
 * la detección de categoría (por ejemplo el link de un canal de WhatsApp).
 */
function cleanCategoryText(text) {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .filter((line) => {
      const plain = stripMarkdown(line).trim();
      if (!plain) return false;
      if (/https?:\/\//i.test(plain)) return false;
      if (/(?:c[oó]mo\s+descargar|tutorial|gu[ií]a)/i.test(plain)) return false;
      if (/^(?:link|enlace|opci[oó]n|servidor|espejo|url|imagen|image|icono|icon|logo|foto|banner)\s*(?:[:：#\-]|\d|$)/i.test(plain)) {
        return false;
      }
      if (/^(?:by|por)\b/i.test(plain) && plain.length < 30) return false;
      return true;
    })
    .join(" ")
    .replace(/https?:\/\/\S+/gi, "");
}

const CATEGORY_RULES = [
  {
    category: "ROMS",
    patterns: [
      /\b(?:roms?|emulador(?:es)?|emulator(?:s)?|ppsspp|retroarch|dolphin emulator|m64plus|n64|psp|ps2|gamecube|gameboy|gba|nds|nintendo|consolas?|console launcher)\b/,
    ],
  },
  {
    category: "Juegos",
    patterns: [
      /\b(?:juegos?|games?|gaming|gamer|videojuegos?|jugar|jugador(?:es)?|rpg|shooter|disparos?|racing|carreras?|football|futbol|soccer|strategy|estrategia|puzzle|rompecabezas|sandbox|mundo abierto|open world|simulador(?:es)?|simulator|battle royale|payback|minecraft|mcpe|roblox|brawl|clash|free fire|pubg|call of duty|among us|plants vs zombies|geometry dash|subway surfers|sonic|mario|pokemon|zelda|fnaf|five nights|toca|lego|laser tag|light wars)\b/,
    ],
  },
  {
    category: "Música",
    patterns: [
      /\b(?:musica|music|musical|audio|mp3|spotify|soundcloud|deezer|fl studio|flstudio|daw|piano|guitar(?:ra)?|drums?|bateria|beat|beats|synth(?:esizer)?|sintetizador|instrumentos?|karaoke|podcast|radio|reproductor de musica|music player|virtual dj|dj mixer|mezclador|ecualizador|equalizer|afinador|metronomo|song|songs|cancion(?:es)?|album(?:es)?|sound|sonido|voice changer|cambiar voz|archive ?tune|muso|lark player)\b/,
    ],
  },
  {
    category: "Video",
    patterns: [
      /\b(?:video|videos|pelicula(?:s)?|movies?|film|films|pelis|cine|series?|dramas?|dramawave|dramabox|reelshort|goodshort|novastrim|anime|streaming|stream|netflix|youtube|disney|hbo|prime video|tv|television|documental(?:es)?|documentary|capcut|filmora|kinemaster|inshot|alight motion|wink|moviebox|reproductor de video|video player|iptv|short drama)\b/,
      /\b(?:editor de video|video editor|editar video|edicion de video)\b/,
    ],
  },
  {
    category: "Educación",
    patterns: [
      /\b(?:educacion|educativo|educativa|cursos?|aprender|aprendizaje|idiomas?|duolingo|busuu|mimo|beelinguapp|knowunity|imprint|escuela|colegio|universidad|estudiar|estudio|tareas?|matematicas|ciencias?|historia|lectura|libros?|ebook|diccionario|vocabulario|gramatica|flashcards?|examen|quiz|language|learn)\b/,
    ],
  },
  {
    category: "Social",
    patterns: [
      /\b(?:whatsapp|instagram|tiktok|facebook|twitter|telegram|discord|snapchat|redes sociales|social|chat|mensajeria|mensajero|messenger|comunidad|dating|citas|amistad|sim simi|emochi|threads|bluesky|reddit|pinterest|linkedin|yubo|omegle|likee|kwai|bigolive|poppo|hago)\b/,
    ],
  },
  {
    category: "Herramientas",
    patterns: [
      /\b(?:herramientas?|tools?|utilidad(?:es)?|productividad|fitness|gym|workout|entrenamiento|salud|dieta|seguridad|security|vpn|proxy|diseno|design|viaje|travel|finanzas?|calculadora|calculator|notas|notes|recordatorios?|alarma|reloj|clock|calendario|buscador|asistente|inteligencia artificial|\bia\b|\bai\b|gestor|administrador|limpiador|cleaner|descargador|downloader|traductor|translator|browser|navegador|teclado|keyboard|pdf|escaner|scanner|camara|camera|grabador|recorder|fotos?|photos?|editor|editar|monitor|medidor|linterna|flashlight|sonometro|brujula|compass|clima|weather|smoothcam)\b/,
    ],
  },
];

/**
 * Detecta la categoría a partir del nombre y del texto de la publicación.
 * Devuelve "" si no encuentra ninguna pista clara.
 */
function inferCategory(name, text) {
  const title = normalizeText(name);
  const body = normalizeText(cleanCategoryText(text));
  const haystack = `${title} ${body}`;

  const hasMinecraft = /\b(?:minecraft|mcpe|bedrock|pocket edition)\b/.test(haystack);
  const hasAddonWords =
    /\b(?:add-?ons?|addons?|texture packs?|shaders?|resource packs?|behavior packs?|mcpack|mcaddon)\b/.test(
      haystack,
    );
  if (hasMinecraft && (hasAddonWords || /\bmods?\b/.test(title))) {
    return "Add-ons Minecraft";
  }

  if (
    /(?:\+18|18\+|\b(?:xxx|porn(?:o|ografia)?|adult(?:o|os|a|as)?|hentai|erotic(?:o|a|os|as)?|nsfw|sexo|sexual(?:es)?|waifu)\b)/.test(
      haystack,
    )
  ) {
    return "+18";
  }

  let bestCategory = "";
  let bestScore = 0;
  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const pattern of rule.patterns) {
      if (pattern.test(title)) score += 5;
      if (pattern.test(body)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = rule.category;
    }
  }
  return bestCategory;
}

function currentUpdatedLabel() {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const now = new Date();
  return `${months[now.getMonth()]} ${now.getFullYear()}`;
}

function findExistingApp(apps, title) {
  const titleSlug = slugify(title);
  const titleNorm = normalizeText(title).trim();
  const titleCompact = compactName(title);
  const titleSquashed = squashName(title);

  if (titleSlug) {
    const bySlug = apps.find((app) => app.slug === titleSlug);
    if (bySlug) return { app: bySlug, ambiguous: false, matches: [bySlug] };
  }

  const byNormalized = apps.filter((app) => normalizeText(app.name).trim() === titleNorm);
  if (byNormalized.length === 1) return { app: byNormalized[0], ambiguous: false, matches: byNormalized };

  const byCompact = apps.filter((app) => compactName(app.name) === titleCompact && titleCompact.length > 0);
  if (byCompact.length >= 1) return { app: byCompact[0], ambiguous: byCompact.length > 1, matches: byCompact };

  /* Tolera diferencias de espacios/estilo: "ibis Paint X" ↔ "ibisPaint X Premium". */
  const bySquashed = apps.filter(
    (app) => titleSquashed.length >= 3 && squashName(app.name) === titleSquashed,
  );
  if (bySquashed.length >= 1) {
    return { app: bySquashed[0], ambiguous: bySquashed.length > 1, matches: bySquashed };
  }

  const partial = apps.filter((app) => {
    const name = compactName(app.name);
    return (
      titleCompact.length >= 3 &&
      (name.startsWith(`${titleCompact} `) || titleCompact.startsWith(`${name} `))
    );
  });
  if (partial.length >= 1) return { app: partial[0], ambiguous: partial.length > 1, matches: partial };

  return { app: null, ambiguous: false, matches: [] };
}

function validateAppObject(app) {
  const requiredStrings = [
    "slug",
    "name",
    "description",
    "longDescription",
    "link",
    "iconUrl",
    "emoji",
    "category",
    "version",
    "size",
    "updated",
    "glow",
    "border",
    "text",
  ];
  for (const field of requiredStrings) {
    if (typeof app[field] !== "string" || !app[field].trim()) {
      throw new Error(`Campo inválido o vacío: ${field}`);
    }
  }
  if (app.category.length > 40) {
    throw new Error("La categoría es demasiado larga (máximo 40 caracteres).");
  }
  if (!Array.isArray(app.altLinks)) throw new Error("altLinks debe ser un array");
  if (typeof app.isTop !== "boolean" || typeof app.isNew !== "boolean") {
    throw new Error("isTop/isNew deben ser booleanos");
  }
}

/**
 * Interpreta el texto de una app y devuelve el objeto listo para guardar.
 * No modifica archivos.
 */
export function parseAppMessage(text, currentApps) {
  const rawLines = text
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (rawLines.length === 0) throw new Error("El mensaje está vacío.");

  const lines = rawLines;
  const firstLine = lines[0];

  let title = "";
  const explicitName = findLineValue(lines, /^\s*(?:nombre|name|app)\s*[:：\-]\s*(.+)$/i);
  if (explicitName) {
    title = cleanAppName(explicitName);
  } else {
    const candidates = lines.filter((line) => {
      const plain = plainKeyLine(line);
      if (/^https?:\/\//i.test(plain)) return false;
      return !/^(versi[oó]n|version|peso|tama[nñ]o|size|categor[ií]a|category|link|enlace|imagen|image|icono|descripci[oó]n|description)\s*[:：\-]/i.test(
        plain,
      );
    });
    for (const candidate of candidates) {
      const cleaned = cleanAppName(candidate);
      if (cleaned) {
        title = cleaned;
        break;
      }
    }
  }
  if (!title) throw new Error("No pude leer el nombre de la app en el mensaje.");

  const versionRaw =
    findLineValue(lines, /(?:versi[oó]n|version)\s*[:：\-]?\s*(v?[\w.\-]+)/i) ||
    text.match(/\bv\d+(?:\.\d+)+(?:[a-z0-9.-]*)?/i)?.[0] ||
    "";
  const version = versionRaw.replace(/^v/i, "").trim();

  const sizeRaw = findLineValue(lines, /(?:peso|tama[nñ]o|size)\s*[:：\-]?\s*([\d.,]+\s*(?:KB|MB|GB))/i);
  const sizeMatch = sizeRaw.match(/([\d.,]+)\s*(KB|MB|GB)/i);
  const size = sizeMatch ? `${sizeMatch[1]} ${sizeMatch[2].toUpperCase()}` : "";

  const categoryRaw = findLineValue(lines, /^\s*(?:categor[ií]a|category)\s*[:：\-=]\s*(.+)$/i);
  const descriptionRaw = findLineValue(lines, /(?:descripci[oó]n|description)\s*[:：\-]?\s*([^\n]+)/i);

  const allUrls = extractUrls(text);
  const labeledImage = findUrlNearLabel(lines, [
    /\b(?:imagen|image|icono|icon|logo|foto|banner)\b/i,
  ]);
  const imageUrl =
    labeledImage ||
    allUrls.find((url) => isImageUrl(url)) ||
    "";

  const guideUrls = extractGuideUrls(lines);
  const guideUrlSet = new Set(guideUrls);
  const labeledLink = findUrlNearLabel(lines, [
    /\b(?:link|links|enlace|enlaces|descarg\w*|url|opci[oó]n\s*\d+|servidor\w*)\b/i,
  ]);
  const rawLinkCandidates = allUrls.filter(
    (url) => url !== imageUrl && isDownloadCandidate(url) && !guideUrlSet.has(url),
  );

  /* Prioridad: Link 1, Link 2, Link 3... aunque en el mensaje aparezca
     primero el Link 2. Después cualquier link con etiqueta y el resto. */
  const numberedLinks = extractNumberedLinks(lines);
  const prioritizedLinks = [];
  const pushCandidate = (url, label = "") => {
    if (!isDownloadCandidate(url) || url === imageUrl || guideUrlSet.has(url)) return;
    if (prioritizedLinks.some((item) => item.url === url)) return;
    prioritizedLinks.push({ url, label });
  };

  for (const number of [...numberedLinks.keys()].sort((a, b) => a - b)) {
    pushCandidate(numberedLinks.get(number), `Link ${number}`);
  }
  pushCandidate(labeledLink, "Link");
  for (const url of rawLinkCandidates) pushCandidate(url);

  const existingResult = findExistingApp(currentApps, title);
  const existing = existingResult.app;

  if (!prioritizedLinks.length) {
    throw new Error("No encontré el link de descarga. Añade una línea tipo: Link: https://...");
  }

  const link = prioritizedLinks[0]?.url || existing.link;
  const extraLinks = prioritizedLinks
    .slice(1)
    .map((item, index) => ({
      label: /^Link \d+$/.test(item.label) ? item.label : `Opción ${index + 2}`,
      url: item.url,
    }));
  const altLinks = extraLinks.length > 0 ? extraLinks : (existing?.altLinks ?? []);

  const warnings = [];
  if (!version && !existing) warnings.push("No encontré versión; usé 1.0.0.");
  if (!size && !existing) warnings.push("No encontré peso; usé 'Variable'.");
  if (!imageUrl && !existing) warnings.push("No encontré imagen; usé el logo por defecto.");

  const categoryInfo = resolveCategoryInfo(categoryRaw, {
    existingCategories: currentApps.map((app) => app.category).filter(Boolean),
  });
  const explicitCategory = categoryInfo.category;
  const inferredCategory = inferCategory(title, text);
  const category =
    explicitCategory || existing?.category || inferredCategory || "Herramientas";

  const knownCategories = new Set(
    [...BASE_CATEGORIES, "Foto/Video", ...currentApps.map((app) => app.category).filter(Boolean)].map(
      (item) => normalizeText(item),
    ),
  );
  const isNewCategory = Boolean(explicitCategory) && !knownCategories.has(normalizeText(category));
  if (categoryInfo.typo && categoryRaw) {
    warnings.push(`Categoría corregida automáticamente: "${categoryRaw.trim()}" → "${category}".`);
  }
  if (isNewCategory) {
    warnings.push(`Categoría nueva: "${category}". Se mostrará en su propio apartado en la web.`);
  }

  const style = getCategoryStyle(category);
  const providedDescription = descriptionRaw;
  const description =
    providedDescription ||
    existing?.description ||
    `${title} es una app de ${category} para Android con todas sus funciones desbloqueadas.`;
  const longDescription =
    existing?.longDescription ||
    `${title} es una aplicación de ${category} para Android. Esta versión ${version || "actualizada"} incluye las funciones premium desbloqueadas, sin anuncios y lista para instalar.`;
  const versionFinal = version || existing?.version || "1.0.0";
  const sizeFinal = size || existing?.size || "Variable";
  const iconUrl = imageUrl || existing?.iconUrl || DEFAULT_ICON;
  const slug = existing?.slug || slugify(title);
  if (!slug) throw new Error("No pude generar un slug válido para la app.");

  const featureSet = buildFeatureSet(
    {
      slug,
      name: existing?.name ?? title,
      category,
      description,
      longDescription,
      text,
      previousModFeatures: existing?.modFeatures,
      previousPremiumFeatures: existing?.premiumFeatures,
    },
    PROFILES,
  );

  const app = {
    ...(existing ?? {}),
    slug,
    name: existing?.name ?? title,
    description,
    longDescription,
    link,
    altLinks,
    iconUrl,
    emoji: existing?.emoji ?? style.emoji,
    category,
    isTop: existing?.isTop ?? false,
    isNew: existing?.isNew ?? true,
    version: versionFinal,
    size: sizeFinal,
    updated: currentUpdatedLabel(),
    glow: style.glow,
    border: style.border,
    text: style.text,
    developer: existing?.developer ?? "PERSONS-COMUNITY",
    rating: existing?.rating ?? 4.5,
    downloads: existing?.downloads ?? 0,
    hasPremiumSection: featureSet.hasPremiumSection,
    premiumFeatures: featureSet.premiumFeatures,
    modFeatures: featureSet.modFeatures,
  };

  if (guideUrls.length > 0) {
    app.downloadGuideUrl = guideUrls[0];
  }

  validateAppObject(app);

  if (existingResult.ambiguous) {
    const names = existingResult.matches.slice(0, 3).map((item) => item.name).join(", ");
    warnings.push(`Había varias coincidencias (${names}); usé "${existing.name}".`);
  }

  return {
    app,
    existing,
    isNew: !existing,
    warnings,
    title,
    categoryInfo: {
      ...categoryInfo,
      isNew: isNewCategory,
      raw: categoryRaw || "",
    },
  };
}

/* ============================================================
   Validación, commit y push
   ============================================================ */

function validateTypeScript() {
  const tscBin = path.join(
    ROOT,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "tsc.cmd" : "tsc",
  );
  if (!fs.existsSync(tscBin)) {
    return { ok: false, stderr: "No encontré node_modules/.bin/tsc. Ejecuta npm install." };
  }
  const result = run(tscBin, ["--noEmit"]);
  if (!result.ok) {
    const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
    return { ok: false, stderr: output.slice(0, 1500) };
  }
  return { ok: true, stderr: "" };
}

function pushToRemote(config) {
  let push = run("git", ["push", "origin", config.branch]);
  if (push.ok) return { ok: true, message: push.stdout || "git push correcto" };

  const pull = run("git", ["pull", "--rebase", "origin", config.branch]);
  if (!pull.ok) {
    run("git", ["rebase", "--abort"]);
    return {
      ok: false,
      message: `git pull --rebase falló: ${(pull.stderr || pull.stdout).slice(0, 500)}`,
    };
  }

  push = run("git", ["push", "origin", config.branch]);
  return {
    ok: push.ok,
    message: push.ok ? push.stdout || "git push correcto" : (push.stderr || push.stdout).slice(0, 500),
  };
}

function commitAndPush(config, message) {
  const status = run("git", ["status", "--porcelain", "--", "data/telegram-apps.json"]);
  let committed = false;

  if (status.stdout) {
    const add = run("git", ["add", "--", "data/telegram-apps.json"]);
    if (!add.ok) return { ok: false, committed: false, message: `git add falló: ${add.stderr}` };
    const commit = run("git", ["commit", "-m", message, "--", "data/telegram-apps.json"]);
    if (!commit.ok) {
      return {
        ok: false,
        committed: false,
        message: `git commit falló: ${(commit.stderr || commit.stdout).slice(0, 500)}`,
      };
    }
    committed = true;
  }

  if (!config.autoPush) {
    return { ok: true, committed, message: "Push automático desactivado." };
  }

  const push = pushToRemote(config);
  return { ok: push.ok, committed, message: push.message };
}

function saveStoreAndPublish(config, store, commitMessage) {
  const previous = fs.existsSync(DATA_FILE) ? fs.readFileSync(DATA_FILE, "utf8") : null;
  writeJson(DATA_FILE, store);

  const validation = validateTypeScript();
  if (!validation.ok) {
    if (previous !== null) fs.writeFileSync(DATA_FILE, previous);
    throw new Error(`El cambio no pasó TypeScript y no se guardó:\n${validation.stderr}`);
  }

  return commitAndPush(config, commitMessage);
}

/* ============================================================
   Manejo de mensajes
   ============================================================ */

async function handleAppMessage(config, chatId, text) {
  const currentApps = await loadCurrentApps();
  const parsed = parseAppMessage(text, currentApps);
  const { app, existing, isNew, warnings } = parsed;

  const store = readStore();
  const index = store.apps.findIndex((item) => item.slug === app.slug);
  if (index >= 0) store.apps[index] = app;
  else store.apps.push(app);
  store.recentOrder = [app.slug, ...store.recentOrder.filter((slug) => slug !== app.slug)];

  const action = isNew ? "añade" : "actualiza";
  console.log(
    `Interpretada ${isNew ? "app nueva" : `actualización de ${existing.name}`}: ${app.name} → ${app.link}`,
  );
  const commitResult = saveStoreAndPublish(
    config,
    store,
    `Bot Telegram: ${action} ${app.name}`,
  );
  if (!commitResult.ok) {
    console.error(`Falló git push/commit para ${app.name}: ${commitResult.message}`);
  }

  const lines = [];
  lines.push(isNew ? `✅ App agregada: ${app.name}` : `✅ App actualizada: ${app.name}`);
  if (existing) lines.push(`🔍 Coincidió con: ${existing.name} (${existing.slug})`);
  lines.push(`📦 ${app.version} · ${app.size}`);
  lines.push(`📂 ${app.category}`);
  lines.push(`🔗 ${app.link}`);
  if (warnings.length) {
    lines.push("");
    lines.push("Avisos:");
    for (const warning of warnings) lines.push(`• ${warning}`);
  }
  lines.push("");
  if (!commitResult.ok) {
    lines.push(`⚠️ Se guardó y validó, pero falló la subida a GitHub: ${commitResult.message}`);
    lines.push("Cuando se arregle, usa /push.");
  } else if (config.autoPush) {
    lines.push("❤️ Like para más apps");
  } else {
    lines.push("💾 Guardado y validado (push automático desactivado).");
  }

  await reply(config, chatId, lines.join("\n"));
}

async function handleDelete(config, chatId, slugRaw) {
  const slug = slugify(slugRaw);
  if (!slug) {
    await reply(config, chatId, "Uso: /borrar slug-de-la-app");
    return;
  }
  const store = readStore();
  const index = store.apps.findIndex((app) => app.slug === slug);
  if (index === -1) {
    await reply(config, chatId, `No encontré "${slug}" en las apps gestionadas por el bot.`);
    return;
  }
  const [removed] = store.apps.splice(index, 1);
  store.recentOrder = store.recentOrder.filter((item) => item !== slug);
  const commitResult = saveStoreAndPublish(
    config,
    store,
    `Bot Telegram: elimina ${removed.name}`,
  );
  if (!commitResult.ok) {
    await reply(
      config,
      chatId,
      `Se quitó "${removed.name}" y se validó, pero falló git push: ${commitResult.message}\nPrueba /push.`,
    );
    return;
  }
  await reply(
    config,
    chatId,
    `🗑️ Se quitó "${removed.name}" (${slug}) del catálogo del bot y se subió el cambio.`,
  );
}

async function handleCommand(config, chatId, userId, text) {
  const [commandRaw, ...args] = text.split(/\s+/);
  const command = commandRaw.split("@")[0].toLowerCase();
  const argument = args.join(" ").trim();

  if (command === "/start" || command === "/help" || command === "/ayuda") {
    await reply(config, chatId, HELP_TEXT);
    return;
  }

  if (command === "/id") {
    await reply(config, chatId, `Chat ID: ${chatId}\nUser ID: ${userId ?? "desconocido"}`);
    return;
  }

  if (command === "/estado") {
    const store = readStore();
    const status = run("git", ["status", "--porcelain"]);
    const lines = [
      "🤖 Estado del bot",
      `Rama: ${config.branch}`,
      `Push automático: ${config.autoPush ? "sí" : "no"}`,
      `Apps gestionadas por el bot: ${store.apps.length}`,
      `Últimas en recentOrder: ${store.recentOrder.slice(0, 5).join(", ") || "ninguna"}`,
      `Cambios locales sin commit: ${status.stdout ? "sí" : "no"}`,
    ];
    await reply(config, chatId, lines.join("\n"));
    return;
  }

  if (command === "/apps") {
    const store = readStore();
    if (store.apps.length === 0) {
      await reply(config, chatId, "Todavía no hay apps agregadas por el bot.");
      return;
    }
    const bySlug = new Map(store.apps.map((app) => [app.slug, app]));
    const ordered = [
      ...store.recentOrder.map((slug) => bySlug.get(slug)).filter(Boolean),
      ...store.apps.filter((app) => !store.recentOrder.includes(app.slug)),
    ];
    const list = ordered
      .slice(0, 40)
      .map((app) => `• ${app.name} — v${app.version} (${app.slug})`)
      .join("\n");
    await reply(
      config,
      chatId,
      `📱 Apps del bot (${store.apps.length}):\n${list}${store.apps.length > 40 ? "\n…" : ""}`,
    );
    return;
  }

  if (command === "/borrar" || command === "/eliminar" || command === "/remove") {
    await handleDelete(config, chatId, argument);
    return;
  }

  if (command === "/push" || command === "/subir") {
    const push = pushToRemote(config);
    await reply(
      config,
      chatId,
      push.ok ? `🚀 ${push.message}` : `❌ No se pudo subir: ${push.message}`,
    );
    return;
  }

  await reply(config, chatId, `Comando no reconocido.\n\n${HELP_TEXT}`);
}

async function handleUpdate(config, update) {
  const isChannelPost = Boolean(update.channel_post || update.edited_channel_post);
  const message =
    update.message ||
    update.channel_post ||
    update.edited_message ||
    update.edited_channel_post;
  if (!message) return;

  const rawText =
    typeof message.text === "string"
      ? message.text
      : typeof message.caption === "string"
        ? message.caption
        : null;
  if (rawText === null) return;

  const chatId = message.chat?.id;
  const userId = message.from?.id;
  if (!chatId) return;

  /* Evita que el bot se responda a sí mismo en el canal y entre en bucle. */
  if (
    typeof message.message_id === "number" &&
    sentMessageKeys.has(`${chatId}:${message.message_id}`)
  ) {
    return;
  }

  /* Si aún no hay TELEGRAM_CHAT_ID, el bot solo sirve para descubrir el ID. */
  if (!config.chatId) {
    await reply(
      config,
      chatId,
      `Chat ID detectado: ${chatId}\nUser ID: ${userId ?? "desconocido"}\n\nAgrega TELEGRAM_CHAT_ID=${chatId} a .env.local y reinicia el bot.`,
    );
    return;
  }

  if (String(chatId) !== String(config.chatId)) {
    console.log(`Mensaje ignorado de chat no autorizado: ${chatId}`);
    return;
  }
  /* En publicaciones de canal no hay "from" de usuario; manda el chat configurado. */
  if (config.userId && !isChannelPost && String(userId) !== String(config.userId)) {
    console.log(`Usuario no autorizado en el chat ${chatId}: ${userId}`);
    await reply(config, chatId, "⛔ No estás autorizado para usar este bot.");
    return;
  }

  const kind = update.channel_post
    ? "channel_post"
    : update.edited_channel_post
      ? "edited_channel_post"
      : update.edited_message
        ? "edited_message"
        : "message";
  console.log(
    `📩 ${kind} recibido del chat ${chatId} (${typeof message.text === "string" ? "texto" : "caption"})`,
  );

  const text = expandMessageLinks(message).trim();
  if (!text) return;

  if (text.startsWith("/")) {
    await handleCommand(config, chatId, userId, text);
    return;
  }

  try {
    await handleAppMessage(config, chatId, text);
  } catch (error) {
    if (isChannelPost) {
      console.log(`Publicación de canal ignorada (sin formato completo): ${error.message}`);
      return;
    }
    console.error("Error procesando mensaje:", error);
    await reply(config, chatId, `❌ ${error.message || "Error procesando el mensaje."}`);
  }
}

/* ============================================================
   Bucle principal
   ============================================================ */

function acquireLock() {
  try {
    const raw = fs.readFileSync(LOCK_FILE, "utf8").trim();
    const pid = Number(raw);
    if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) {
      try {
        process.kill(pid, 0);
        console.error(
          `Ya hay otra instancia del bot corriendo (PID ${pid}). Deténla antes de iniciar otra.`,
        );
        process.exit(1);
      } catch {
        /* PID viejo: el archivo quedó de una ejecución anterior. */
      }
    }
  } catch {
    /* Todavía no existe el archivo de bloqueo. */
  }
  fs.writeFileSync(LOCK_FILE, String(process.pid));
}

function releaseLock() {
  try {
    const raw = fs.readFileSync(LOCK_FILE, "utf8").trim();
    if (Number(raw) === process.pid) fs.unlinkSync(LOCK_FILE);
  } catch {
    /* nada */
  }
}

async function main() {
  acquireLock();
  loadEnv();

  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!token) {
    console.error(
      "Falta TELEGRAM_BOT_TOKEN. Crea un bot con @BotFather y agrega el token a .env.local.",
    );
    process.exit(1);
  }

  const config = {
    token,
    chatId: (process.env.TELEGRAM_CHAT_ID || "").trim(),
    userId: (process.env.TELEGRAM_USER_ID || "").trim(),
    branch: (process.env.GIT_BRANCH || "main").trim() || "main",
    autoPush: process.env.TELEGRAM_AUTO_PUSH !== "false",
  };

  const once = process.argv.includes("--once");
  let state = readState();

  if (!config.chatId) {
    console.warn(
      "TELEGRAM_CHAT_ID no está configurado: el bot solo responderá con tu chat ID. Envía cualquier mensaje al bot para obtenerlo.",
    );
  }
  console.log(
    `🤖 Bot iniciado (${once ? "una pasada" : "long polling"}) · rama ${config.branch} · push=${config.autoPush ? "sí" : "no"}`,
  );

  await deleteWebhook(config);

  try {
    await telegramApi(config, "setMyCommands", {
      commands: [
        { command: "start", description: "Cómo usar el bot" },
        { command: "estado", description: "Estado del bot" },
        { command: "apps", description: "Apps agregadas por el bot" },
        { command: "borrar", description: "Quitar una app del bot" },
        { command: "push", description: "Subir cambios a GitHub" },
        { command: "id", description: "Ver mi chat ID" },
      ],
    });
  } catch {
    /* No es crítico si falla setMyCommands */
  }

  for (;;) {
    let updates;
    try {
      updates = await telegramApi(
        config,
        "getUpdates",
        {
          offset: state.offset,
          timeout: once ? 0 : 30,
          allowed_updates: ["message", "channel_post", "edited_channel_post"],
        },
        once ? 20000 : 45000,
      );
    } catch (error) {
      /* Si alguien volvió a activar un webhook mientras el bot corría,
         lo quitamos y reintentamos en vez de quedarnos en bucle. */
      if (/webhook/i.test(error.message) && (await deleteWebhook(config))) {
        await sleep(1000);
        continue;
      }
      console.error("Error consultando Telegram:", error.message);
      if (once) process.exit(1);
      await sleep(5000);
      continue;
    }

    if (!Array.isArray(updates) || updates.length === 0) {
      if (once) break;
      continue;
    }

    for (const update of updates) {
      state.offset = Math.max(state.offset, Number(update.update_id) + 1);
      try {
        await handleUpdate(config, update);
      } catch (error) {
        console.error("Error inesperado con una actualización:", error);
      } finally {
        writeJson(STATE_FILE, state);
      }
    }

    if (once) break;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  process.on("exit", releaseLock);
  process.on("SIGINT", () => process.exit(0));
  process.on("SIGTERM", () => process.exit(0));
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
