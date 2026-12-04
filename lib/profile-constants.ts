/* ============================================================
   Límites de la foto de perfil pública.

   La foto se comprime en el navegador antes de subirla, así que
   estos límites son de seguridad y para que el ranking no pese
   demasiado. El servidor y el cliente usan los mismos valores.
   ============================================================ */

/** Tamaño máximo (en caracteres) del data URL que acepta el servidor. */
export const MAX_PROFILE_PHOTO_CHARS = 300_000;

/** Objetivo de compresión del cliente: bastante por debajo del máximo. */
export const TARGET_PROFILE_PHOTO_CHARS = 140_000;

/** Lado del avatar cuadrado que se genera. */
export const PROFILE_PHOTO_SIZE = 320;

/** Tamaño máximo del archivo original que puede elegir el usuario. */
export const MAX_PROFILE_FILE_BYTES = 2 * 1024 * 1024;
