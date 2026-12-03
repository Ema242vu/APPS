/* ============================================================
   Tipos mínimos de Cloudflare D1.

   El proyecto no instala @cloudflare/workers-types, así que
   definimos sólo lo que usamos y añadimos el binding "DB"
   al entorno de Cloudflare.
   ============================================================ */

export type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<unknown>;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<{ results: T[] }>;
};

export type D1BatchResult<T = unknown> = {
  results?: T[];
  success?: boolean;
  meta?: { changes?: number };
};

export type D1DatabaseLike = {
  prepare(query: string): D1Statement;
  /**
   * Ejecuta varias sentencias en un solo viaje a D1 (opcional para
   * que la web siga funcionando en entornos que no lo soporten).
   */
  batch?<T = unknown>(statements: D1Statement[]): Promise<D1BatchResult<T>[]>;
};

declare global {
  interface CloudflareEnv {
    DB?: D1DatabaseLike;
  }
}
