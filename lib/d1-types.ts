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

export type D1DatabaseLike = {
  prepare(query: string): D1Statement;
};

declare global {
  interface CloudflareEnv {
    DB?: D1DatabaseLike;
  }
}
