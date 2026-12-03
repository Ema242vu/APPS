/* ============================================================
   Utilidades de fecha y hora (ranking y perfiles públicos).

   Se usan en el cliente: las horas se muestran en la hora local
   del visitante, no en UTC.
   ============================================================ */

/** Hora local exacta de un punto (ej. "hoy a las 15:42"). */
export function formatPointTime(ts: number): string {
  if (!ts) return "";
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const time = date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return `hoy a las ${time}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const wasYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (wasYesterday) return `ayer a las ${time}`;

  const day = date.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return `${day} a las ${time}`;
}

/** Tiempo relativo corto (ej. "hace 5 min"). */
export function timeAgo(ts: number): string {
  if (!ts) return "";
  const diff = Date.now() - ts;
  if (diff < 0) return "";
  if (diff < 60_000) return "ahora mismo";
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

/**
 * Tiempo medio entre dos extremos. Devuelve null si no hay
 * suficiente historial (menos de 2 eventos).
 */
export function averageInterval(
  first: number | null,
  last: number | null,
  count: number
): number | null {
  if (!first || !last || count < 2 || last <= first) return null;
  return (last - first) / (count - 1);
}

/** Duración legible (ej. "2 h 15 min", "3 d 4 h"). */
export function formatInterval(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const mins = Math.max(1, Math.round(ms / 60_000));
  if (mins < 60) return `${mins} min`;

  const hours = Math.floor(mins / 60);
  const remMin = mins % 60;
  if (hours < 24) return remMin > 0 ? `${hours} h ${remMin} min` : `${hours} h`;

  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return remH > 0 ? `${days} d ${remH} h` : `${days} d`;
}
