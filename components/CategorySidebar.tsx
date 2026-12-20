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
};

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
                      <span aria-hidden="true">{EMOJIS[cat] ?? "📂"}</span>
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
