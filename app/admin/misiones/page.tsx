"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MISSION_DAYS,
  missionRewardIcon,
  missionRewardLabel,
  type MissionReward,
  type MissionRewardStatus,
} from "@/lib/missions";

type MissionRow = {
  username: string;
  profilePhoto: string | null;
  reward: MissionReward | null;
  startedAt: number;
  currentDay: number;
  completedDays: number;
  completedAt: number | null;
  rewardStatus: MissionRewardStatus;
  rewardDeliveredAt: number | null;
  totalDone: number;
  lastMissionAt: number | null;
};

type Stats = {
  started: number;
  completed: number;
  pending: number;
  delivered: number;
  robux: number;
  diamantes: number;
};

type ResponseData = {
  stats: Stats;
  listado: MissionRow[];
};

const fecha = (ms: number | null) =>
  ms
    ? new Date(ms).toLocaleString("es", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";

export default function AdminMisionesPage() {
  const router = useRouter();
  const [data, setData] = useState<ResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const load = useCallback(
    async (term: string) => {
      setLoading(true);
      setError("");

      try {
        const res = await fetch("/api/missions/admin/list", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ search: term }),
        });
        const json = await res.json().catch(() => null);

        if (!res.ok || !json) {
          throw new Error(json?.error || "No se pudieron cargar las misiones.");
        }

        setData(json as ResponseData);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Error inesperado";
        if (message.toLowerCase().includes("sesión")) {
          router.push("/admin/login");
          return;
        }
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load("");
  }, [load]);

  const doSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    await load(searchTerm.trim());
  };

  const toggleDelivered = async (row: MissionRow) => {
    try {
      const res = await fetch("/api/missions/admin/deliver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: row.username,
          delivered: row.rewardStatus !== "delivered",
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.msg || json?.error || "No se pudo actualizar.");
        return;
      }
      await load(searchTerm.trim());
    } catch {
      setError("No se pudo actualizar la recompensa.");
    }
  };

  const stats = data?.stats;
  const rows = data?.listado ?? [];

  const card = {
    background: "var(--bg-card)",
    border: "1px solid var(--border-color)",
    borderRadius: 16,
    padding: 16,
  };

  const cell = {
    padding: "9px 10px",
    borderBottom: "1px solid var(--border-color)",
    fontSize: 13,
    textAlign: "left" as const,
    whiteSpace: "nowrap" as const,
  };

  const statCards = [
    { label: "Rachas iniciadas", value: stats?.started ?? 0, icon: "🔥" },
    { label: "Completadas", value: stats?.completed ?? 0, icon: "🏆" },
    { label: "Pendientes", value: stats?.pending ?? 0, icon: "⏳" },
    { label: "Entregadas", value: stats?.delivered ?? 0, icon: "✅" },
    { label: "Robux", value: stats?.robux ?? 0, icon: "🟢" },
    { label: "Diamantes", value: stats?.diamantes ?? 0, icon: "💎" },
  ];

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "var(--bg-primary)",
        color: "var(--text-primary)",
        padding: "20px 16px 60px",
      }}
    >
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 20,
          }}
        >
          <div>
            <h1 style={{ fontSize: 24, margin: 0 }}>Misiones diarias</h1>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
              Rachas de 7 días, recompensas y entregas.
            </p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link
              href="/admin/referidos"
              style={{
                padding: "7px 12px",
                borderRadius: 8,
                border: "1px solid var(--border-color)",
                color: "var(--text-primary)",
                textDecoration: "none",
                fontSize: 13,
              }}
            >
              👥 Referidos
            </Link>
            <Link
              href="/admin/ruleta"
              style={{
                padding: "7px 12px",
                borderRadius: 8,
                border: "1px solid var(--border-color)",
                color: "var(--text-primary)",
                textDecoration: "none",
                fontSize: 13,
              }}
            >
              🎡 Ruleta antigua
            </Link>
            <button
              type="button"
              onClick={() => void load(searchTerm.trim())}
              style={{
                padding: "7px 12px",
                borderRadius: 8,
                border: "1px solid var(--border-color)",
                background: "transparent",
                color: "var(--text-primary)",
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              Actualizar
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
            gap: 10,
            marginBottom: 18,
          }}
        >
          {statCards.map((item) => (
            <div key={item.label} style={card}>
              <p style={{ margin: 0, fontSize: 20 }}>{item.icon}</p>
              <p style={{ margin: "6px 0 0", fontSize: 24, fontWeight: 800 }}>
                {item.value}
              </p>
              <p style={{ margin: "2px 0 0", fontSize: 11, color: "var(--text-secondary)" }}>
                {item.label}
              </p>
            </div>
          ))}
        </div>

        <form
          onSubmit={doSearch}
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 16,
          }}
        >
          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Buscar usuario..."
            style={{
              flex: 1,
              minWidth: 200,
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid var(--border-color)",
              background: "var(--bg-card)",
              color: "var(--text-primary)",
              fontSize: 13,
              outline: "none",
            }}
          />
          <button
            type="submit"
            style={{
              padding: "10px 18px",
              borderRadius: 10,
              border: "none",
              background: "#a855f7",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            Buscar
          </button>
        </form>

        {error && (
          <p
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid rgba(248,113,113,0.3)",
              background: "rgba(248,113,113,0.08)",
              color: "#fca5a5",
              fontSize: 13,
              marginBottom: 14,
            }}
          >
            {error}
          </p>
        )}

        {loading ? (
          <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>Cargando…</p>
        ) : rows.length === 0 ? (
          <p
            style={{
              ...card,
              margin: 0,
              textAlign: "center",
              color: "var(--text-secondary)",
              fontSize: 13,
            }}
          >
            Todavía no hay rachas registradas.
          </p>
        ) : (
          <div
            style={{
              ...card,
              padding: 0,
              overflow: "hidden",
            }}
          >
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {[
                      "Usuario",
                      "Recompensa",
                      "Progreso",
                      "Inicio",
                      "Completada",
                      "Estado",
                      "Acción",
                    ].map((title) => (
                      <th
                        key={title}
                        style={{
                          ...cell,
                          background: "rgba(255,255,255,0.03)",
                          fontSize: 11,
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: 0.6,
                          color: "var(--text-secondary)",
                        }}
                      >
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.username}>
                      <td style={cell}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span
                            style={{
                              display: "grid",
                              width: 30,
                              height: 30,
                              placeItems: "center",
                              overflow: "hidden",
                              borderRadius: "50%",
                              border: "1px solid var(--border-color)",
                              background: "rgba(0,0,0,0.2)",
                              fontSize: 14,
                              flexShrink: 0,
                            }}
                          >
                            {row.profilePhoto ? (
                              <img
                                src={row.profilePhoto}
                                alt=""
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              "👤"
                            )}
                          </span>
                          <Link
                            href={`/perfil/${encodeURIComponent(row.username)}`}
                            style={{
                              color: "var(--text-primary)",
                              textDecoration: "none",
                              fontWeight: 700,
                            }}
                          >
                            {row.username}
                          </Link>
                        </div>
                      </td>
                      <td style={cell}>
                        {missionRewardIcon(row.reward)} {missionRewardLabel(row.reward)}
                      </td>
                      <td style={cell}>
                        {row.completedDays}/{MISSION_DAYS} días · {row.totalDone}/35 misiones
                      </td>
                      <td style={cell}>{fecha(row.startedAt)}</td>
                      <td style={cell}>{fecha(row.completedAt)}</td>
                      <td style={cell}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "4px 8px",
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 800,
                            background:
                              row.rewardStatus === "delivered"
                                ? "rgba(74,222,128,0.12)"
                                : row.completedAt
                                  ? "rgba(250,204,21,0.12)"
                                  : "rgba(255,255,255,0.05)",
                            color:
                              row.rewardStatus === "delivered"
                                ? "#4ade80"
                                : row.completedAt
                                  ? "#facc15"
                                  : "var(--text-secondary)",
                          }}
                        >
                          {row.rewardStatus === "delivered"
                            ? "Entregada"
                            : row.completedAt
                              ? "Pendiente"
                              : "En curso"}
                        </span>
                      </td>
                      <td style={cell}>
                        {row.completedAt ? (
                          <button
                            type="button"
                            onClick={() => void toggleDelivered(row)}
                            style={{
                              padding: "7px 11px",
                              borderRadius: 8,
                              border: "1px solid var(--border-color)",
                              background:
                                row.rewardStatus === "delivered"
                                  ? "rgba(248,113,113,0.08)"
                                  : "rgba(74,222,128,0.12)",
                              color:
                                row.rewardStatus === "delivered"
                                  ? "#fca5a5"
                                  : "#4ade80",
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            {row.rewardStatus === "delivered"
                              ? "Volver a pendiente"
                              : "Marcar entregada"}
                          </button>
                        ) : (
                          <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p
          style={{
            marginTop: 16,
            fontSize: 11,
            color: "var(--text-secondary)",
            lineHeight: 1.6,
          }}
        >
          La recompensa se entrega manualmente por Telegram. Usa «Marcar
          entregada» cuando hayas enviado los Robux o los diamantes.
        </p>
      </div>
    </main>
  );
}
