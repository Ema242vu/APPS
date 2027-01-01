"use client";

export type CategoryGroup = {
  title: string;
  items: string[];
};

type CategorySidebarProps = {
  groups: CategoryGroup[];
  counts: Record<string, number>;
  selected: string;
  onSelect: (name: string) => void;
};

const EMOJIS: Record<string, string> = {
  Todas: "🗂️",
  Apps: "📱",
  Juegos: "🎮",
  Video: "🎬",
  Música: "🎵",
  Social: "💬",
  Herramientas: "🔧",
  Educación: "📚",
  "+18": "🔞",
  ROMS: "💾",
  "Add-ons Minecraft": "🧱",
  Streaming: "📺",
  Fotografía: "📷",
  "Edición de video": "✂️",
  IA: "🤖",
  Fitness: "💪",
  Productividad: "📋",
  Seguridad: "🛡️",
  Diseño: "🎨",
  Emuladores: "🕹️",
  Viajes: "🧭",
  Launchers: "🚀",
  "Comida y bebida": "🍽️",
  Moda: "👕",
  Mascotas: "🐾",
  Deportes: "⚽",
  Noticias: "📰",
  Compras: "🛒",
  "Estilo de vida": "🌿",
  Criptomonedas: "🪙",
  Tecnología: "💻",
  Finanzas: "💰",
  Hogar: "🏠",
  Belleza: "💄",
  Automóviles: "🚗",
  Familia: "👨‍👩‍👧",
  Ciencia: "🔬",
  Religión: "🙏",
};

function emojiForCategory(category: string): string {
  if (EMOJIS[category]) return EMOJIS[category];
  const rules: Array<[RegExp, string]> = [
    [/launcher|lanzador|personaliz|tema|fondo/i, "🚀"],
    [/comida|cocina|bebida|restaurante|receta/i, "🍽️"],
    [/moda|belleza|ropa|maquillaje/i, "👕"],
    [/mascota|animal|perro|gato/i, "🐾"],
    [/deporte|fitness|gym|salud|bienestar/i, "⚽"],
    [/finanza|cripto|banco|invers|negocio/i, "💰"],
    [/viaje|turismo/i, "✈️"],
    [/noticia|periodico/i, "📰"],
    [/compra|tienda/i, "🛒"],
    [/tecnologia|ciencia|ia|software/i, "💻"],
    [/familia|bebe|hogar|casa/i, "🏠"],
  ];
  return rules.find(([pattern]) => pattern.test(category))?.[1] ?? "📂";
}

export default function CategorySidebar({
  groups,
  counts,
  selected,
  onSelect,
}: CategorySidebarProps) {
  return (
    <aside className="store-sidebar" aria-label="Categorías de apps">
      <div className="sidebar-card">
        <div className="sidebar-heading">Categorías</div>
        <div className="sidebar-groups hide-scrollbar">
          {groups.map((group) => (
            <div key={group.title} className="sidebar-group">
              <div className="sidebar-group-title">{group.title}</div>
              {group.items.map((cat) => {
                const active = selected === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onSelect(cat)}
                    className={`sidebar-item bounce-click${active ? " active" : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    <span className="sidebar-item-label">
                      <span aria-hidden="true">{emojiForCategory(cat)}</span>
                      <span>{cat}</span>
                    </span>
                    <span className="sidebar-count">{counts[cat] ?? 0}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
