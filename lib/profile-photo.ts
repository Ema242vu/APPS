/* ============================================================
   Foto de perfil pública (cliente).

   - Recorta la imagen en cuadrado y la comprime a 320×320 JPEG
     antes de guardarla. Así el ranking no devuelve fotos enormes.
   - `syncProfilePhoto` publica la foto en /api/profile/photo.
     Guarda una firma en localStorage para no repetir la subida en
     cada página; si falla, se reintenta la próxima vez.
   ============================================================ */

import {
  MAX_PROFILE_FILE_BYTES,
  MAX_PROFILE_PHOTO_CHARS,
  PROFILE_PHOTO_SIZE,
  TARGET_PROFILE_PHOTO_CHARS,
} from "@/lib/profile-constants";

const SYNC_KEY = "persons_public_photo_sig_v1_";

type ImageSource = ImageBitmap | HTMLImageElement;

function loadImageFromFile(file: File): Promise<ImageSource> {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file).catch(() => loadImageFromUrl(URL.createObjectURL(file)));
  }
  return loadImageFromUrl(URL.createObjectURL(file));
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la imagen."));
    };
    img.src = url;
  });
}

/** Dibuja la imagen recortada en un cuadrado y la devuelve en JPEG. */
function drawSquare(image: ImageSource): string {
  if (!image.width || !image.height) {
    throw new Error("La imagen no es válida.");
  }

  const size = PROFILE_PHOTO_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen.");

  /* Fondo oscuro para las fotos con transparencia. */
  ctx.fillStyle = "#0b0c10";
  ctx.fillRect(0, 0, size, size);

  const scale = Math.max(size / image.width, size / image.height);
  const width = image.width * scale;
  const height = image.height * scale;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    (size - width) / 2,
    (size - height) / 2,
    width,
    height
  );

  let quality = 0.86;
  let result = canvas.toDataURL("image/jpeg", quality);
  while (result.length > TARGET_PROFILE_PHOTO_CHARS && quality > 0.42) {
    quality -= 0.08;
    result = canvas.toDataURL("image/jpeg", quality);
  }

  return result;
}

/** Comprime la imagen que el usuario acaba de elegir. */
export async function compressProfilePhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Sube una imagen.");
  }
  if (file.size > MAX_PROFILE_FILE_BYTES) {
    throw new Error("Máximo 2 MB.");
  }

  const image = await loadImageFromFile(file);
  try {
    const result = drawSquare(image);
    if (result.length > MAX_PROFILE_PHOTO_CHARS) {
      throw new Error("La foto es demasiado grande. Prueba con otra.");
    }
    return result;
  } finally {
    if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) {
      image.close();
    }
  }
}

/** Comprime una foto antigua que ya estaba guardada en localStorage. */
async function preparePhoto(photo: string): Promise<string> {
  if (photo.length <= TARGET_PROFILE_PHOTO_CHARS) return photo;

  const image = await loadImageFromUrl(photo);
  return drawSquare(image);
}

function signature(photo: string): string {
  return `${photo.length}:${photo.slice(0, 64)}:${photo.slice(-48)}`;
}

const inFlight = new Map<string, Promise<boolean>>();

/**
 * Publica la foto en el servidor. Devuelve `true` si ya estaba
 * publicada o si se acaba de guardar; `false` si no se pudo.
 */
export async function syncProfilePhoto(
  username: string,
  photo?: string | null
): Promise<boolean> {
  if (!username || !photo) return true;
  if (typeof window === "undefined") return false;

  const key = `${SYNC_KEY}${username}`;
  const sig = signature(photo);

  try {
    if (localStorage.getItem(key) === sig) return true;
  } catch {
    /* Si localStorage no está disponible, se intenta publicar igual. */
  }

  /* Sólo se aceptan fotos subidas como data URL. */
  if (!photo.startsWith("data:image/")) {
    try {
      localStorage.setItem(key, sig);
    } catch {}
    return false;
  }

  const flightKey = `${username}:${sig}`;
  const current = inFlight.get(flightKey);
  if (current) return current;

  const task = (async () => {
    try {
      const prepared = await preparePhoto(photo);
      if (prepared.length > MAX_PROFILE_PHOTO_CHARS) return false;

      const res = await fetch("/api/profile/photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ profilePhoto: prepared }),
      });
      if (!res.ok) return false;

      try {
        localStorage.setItem(key, sig);
      } catch {}
      return true;
    } catch {
      return false;
    } finally {
      inFlight.delete(flightKey);
    }
  })();

  inFlight.set(flightKey, task);
  return task;
}
