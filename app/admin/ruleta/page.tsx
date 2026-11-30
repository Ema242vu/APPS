"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Prize = {
  code: string;
  username: string;
  label: string;
  kind: string;
  amount: number;
  spins: number;
  createdAt: number;
  delivered: boolean;
  deliveredAt: number | null;
};

type Stats = {
  girosTotales: number;
  cuentas: number;
  premiosTotales: number;
  robux: number;
  diamantes: number;
  regalos: number;
  pendientes: number;
  entregados: number;
};

type ResponseData = {
  stats: Stats;
  listado: Prize[];
};

const fecha = (ms: number) =>
  ms ? new Date(ms).toLocaleString("es", { dateStyle: "short", timeStyle: "short" }) : "—";

export default function AdminRuletaPage() {
  const router = useRouter();
  const [data, setData] = useState<ResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyResult, setVerifyResult] = useState<string>("");
  const [verifyOk, setVerifyOk] = useState(false);

  const load = useCallback(async (term: string) => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/roulette/admin/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ search: term }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json) {
        throw new Error(json?.error || "No se pudieron cargar los premios.");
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
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load("");
  }, [load]);

  const doSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await load(searchTerm.trim());
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyResult("");
    setVerifyOk(false);

    try {
      const res = await fetch("/api/roulette/admin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: verifyCode.trim() }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json) {
        setVerifyResult(json?.error || "No se pudo verificar el código.");
        return;
      }

      if (!json.real) {
        setVerifyOk(false);
        setVerifyResult(`❌ ${json.reason || "El código no es real."}`);
        return;
      }

      const p = json.prize as Prize;
      setVerifyOk(true);
      setVerifyResult(
        `✅ CÓDIGO REAL\nUsuario: ${p.username}\nPremio: ${p.label}\nGiro nº ${p.spins}\nFecha: ${fecha(
          p.createdAt
        )}\nEstado: ${p.delivered ? "entregado" : "pendiente"}`
      );
    } catch {
      setVerifyOk(false);
      setVerifyResult("No se pudo verificar el código.");
    }
  };

  const toggleDelivered = async (prize: Prize) => {
    try {
      const res = await fetch("/api/roulette/admin/deliver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: prize.code, delivered: !prize.delivered }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.msg || json?.error || "No se pudo actualizar.");
        return;
      }
      await load(searchTerm);
    } catch {
      setError("No se pudo actualizar el premio.");
    }
  };

  const logout = async () => {
    await fetch("/api/referrals/admin/logout", { method: "POST" }).catch(() => null);
    router.push("/admin/login");
    router.refresh();
  };

  const celda = {
    padding: "8px 10px",
    borderBottom: "1px solid var(--border-color)",
    fontSize: 13,
    textAlign: "left" as const,
    whiteSpace: "nowrap" as const,
  };

  const tarjeta = {
    background: "var(--bg-card)",
    border: "1px solid var(--border-color)",
    borderRadius: 16,
    padding: 16,
  };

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
            <h1 style={{ fontSize: 24, margin: 0 }}>🎡 Panel de la ruleta</h1>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
              Comprueba que los códigos de premio son reales y marca los ya
              entregados.
            </p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={() => load(searchTerm)} style={{ cursor: "pointer" }}>
              Actualizar
            </button>
            <button onClick={logout} style={{ cursor: "pointer" }}>
              Salir
            </button>
          </div>
        </div>

        {/* Verificador de códigos */}
        <form onSubmit={verify} style={{ ...tarjeta, marginBottom: 20 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
            🔍 Verificar un código de premio
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
              placeholder="PREMIO-RBX80-XXXXXX"
              style={{
                flex: 1,
                minWidth: 220,
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid var(--border-color)",
                background: "var(--bg-primary)",
                color: "var(--text-primary)",
                fontSize: 14,
                letterSpacing: "1px",
              }}
            />
            <button
              type="submit"
              style={{
                padding: "10px 18px",
                borderRadius: 10,
                border: "none",
                background: "#facc15",
                color: "#000",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Verificar
            </button>
          </div>
          {verifyResult && (
            <pre
              style={{
                marginTop: 12,
                marginBottom: 0,
                padding: 12,
                borderRadius: 10,
                background: verifyOk ? "rgba(34,197,94,0.10)" : "rgba(239,68,68,0.10)",
                border: `1px solid ${verifyOk ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.35)"}`,
                fontSize: 13,
                whiteSpace: "pre-wrap",
                fontFamily: "inherit",
              }}
            >
              {verifyResult}
            </pre>
          )}
        </form>

        {loading ? (
          <p style={{ color: "var(--text-muted)" }}>Cargando...</p>
        ) : error ? (
          <p style={{ color: "#fca5a5" }}>{error}</p>
        ) : data ? (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: 12,
                marginBottom: 20,
              }}
            >
              {[
                { label: "Giros totales", value: data.stats.girosTotales },
                { label: "Cuentas", value: data.stats.cuentas },
                { label: "Premios", value: data.stats.premiosTotales },
                { label: "Robux", value: data.stats.robux },
                { label: "Diamantes", value: data.stats.diamantes },
                { label: "Regalos", value: data.stats.regalos },
                { label: "Pendientes", value: data.stats.pendientes },
                { label: "Entregados", value: data.stats.entregados },
              ].map((item) => (
                <div key={item.label} style={tarjeta}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: 1,
                      textTransform: "uppercase",
                      color: "var(--text-muted)",
                    }}
                  >
                    {item.label}
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Buscador */}
            <form onSubmit={doSearch} style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
                placeholder="Buscar por código o usuario"
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border-color)",
                  background: "var(--bg-card)",
                  color: "var(--text-primary)",
                  fontSize: 14,
                }}
              />
              <button
                type="submit"
                style={{
                  padding: "10px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: "#facc15",
                  color: "#000",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Buscar
              </button>
            </form>

            <div style={{ ...tarjeta, padding: 0, overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {[
                      "Código",
                      "Usuario",
                      "Premio",
                      "Giro",
                      "Fecha",
                      "Estado",
                      "",
                    ].map((header) => (
                      <th
                        key={header}
                        style={{
                          ...celda,
                          fontSize: 11,
                          textTransform: "uppercase",
                          letterSpacing: 0.6,
                          color: "var(--text-muted)",
                        }}
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.listado.map((p) => (
                    <tr key={p.code}>
                      <td style={{ ...celda, fontWeight: 700, fontFamily: "monospace" }}>
                        {p.code}
                      </td>
                      <td style={celda}>{p.username}</td>
                      <td style={celda}>{p.label}</td>
                      <td style={celda}>#{p.spins}</td>
                      <td style={celda}>{fecha(p.createdAt)}</td>
                      <td style={celda}>
                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: 20,
                            fontSize: 11,
                            fontWeight: 800,
                            background: p.delivered
                              ? "rgba(34,197,94,0.15)"
                              : "rgba(250,204,21,0.15)",
                            color: p.delivered ? "#34d399" : "#facc15",
                          }}
                        >
                          {p.delivered ? "ENTREGADO" : "PENDIENTE"}
                        </span>
                      </td>
                      <td style={celda}>
                        <button
                          onClick={() => toggleDelivered(p)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 8,
                            border: "none",
                            background: p.delivered ? "#334155" : "#22c55e",
                            color: p.delivered ? "#fff" : "#000",
                            fontWeight: 700,
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          {p.delivered ? "Reabrir" : "Marcar entregado"}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {data.listado.length === 0 && (
                    <tr>
                      <td style={{ ...celda, color: "var(--text-muted)" }} colSpan={7}>
                        Todavía no hay premios en la ruleta.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}
