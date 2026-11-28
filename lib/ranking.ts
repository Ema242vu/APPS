import { createBrowserClient } from "@supabase/ssr";

export type RankingEntry = {
  username: string;
  profilePhoto?: string;
  downloads: number;
  updatedAt: string;
};

function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return createBrowserClient(supabaseUrl!, supabaseKey!);
}

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

/**
 * Devuelve el ranking ordenado de más a menos descargas.
 * Trae los datos desde Supabase (ranking global), no solo del dispositivo.
 */
export async function getRanking(): Promise<RankingEntry[]> {
  const { data, error } = await supabase
    .from("accounts")
    .select("username, profilePhoto, downloads, updatedAt")
    .order("downloads", { ascending: false });

  if (error) {
    console.error("Error fetching ranking from Supabase:", error);
    return [];
  }

  return (data as RankingEntry[]) || [];
}

/**
 * Registra una descarga para el usuario dado.
 * Suma 1 a downloads en Supabase (ranking global)
 * y también actualiza localStorage como cache para la página actual.
 */
export async function recordDownload(username: string, profilePhoto?: string): Promise<void> {
  // 1. Actualizar Supabase (ranking global) - sumar 1 a downloads
  const { error: supaError } = await supabase
    .from("accounts")
    .update({
      downloads: { increment: 1 },
      updatedAt: new Date().toISOString(),
    })
    .eq("username", username);

  if (supaError) {
    console.error("Error recording download to Supabase:", supaError);
  }

  // 2. También actualizar localStorage como cache para la página actual
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("persons_download_ranking_v1");
      const map: Record<string, RankingEntry> = raw
        ? JSON.parse(raw)
        : {};

      const now = new Date().toISOString();
      const prev = map[username];
      map[username] = {
        username,
        profilePhoto,
        downloads: (prev?.downloads || 0) + 1,
        updatedAt: now,
      };

      localStorage.setItem(
        "persons_download_ranking_v1",
        JSON.stringify(map)
      );
    } catch {
      // Ignorar errores de localStorage en SSR
    }
  }
}

/**
 * Resetea el ranking global en Supabase y localStorage.
 */
export async function resetRanking(): Promise<void> {
  // 1. Limpiar Supabase - poner descargas a 0 para todos
  const { error: supaError } = await supabase
    .from("accounts")
    .update({ downloads: 0 });

  if (supaError) {
    console.error("Error resetting ranking in Supabase:", supaError);
  }

  // 2. Limpiar localStorage cache
  if (typeof window !== "undefined") {
    localStorage.removeItem("persons_download_ranking_v1");
  }
}