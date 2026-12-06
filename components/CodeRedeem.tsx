"use client";

import type { JSX } from "react";
import { useState } from "react";
import { applyRedeemedCode } from "@/lib/accounts";
import { useAccount } from "@/lib/use-account";
import { VALID_CODES } from "@/lib/valid-codes";

export default function CodeRedeem(): JSX.Element {
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const { account: acc, ready } = useAccount();
  if (!ready) return <div>Cargando cuenta...</div>;
  if (!acc) return <div>Inicia sesión para canjear códigos.</div>;

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    const raw = code.trim().toUpperCase();
    if (!raw) return setErr("Escribe un código.");

    setBusy(true);

    /* 1) Código del generador de alpha (PERS-XXXX): se valida en el servidor. */
    if (raw.startsWith("PERS-")) {
      try {
        const res = await fetch("/api/codes/redeem", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ code: raw }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
          setBusy(false);
          return setErr(data?.msg || data?.error || "Código inválido o expirado.");
        }
        const applied = applyRedeemedCode(acc, raw);
        setBusy(false);
        if (!applied.ok) return setErr(applied.msg);
        setCode("");
        return setMsg(applied.msg);
      } catch {
        setBusy(false);
        return setErr("No se pudo canjear el código. Inténtalo de nuevo.");
      }
    }

    /* 2) Códigos diarios del administrador (lista local). */
    const r = applyRedeemedCode(acc, raw);
    setBusy(false);
    if (r.ok) {
      setCode("");
      setMsg(r.msg);
    } else {
      setErr(
        VALID_CODES.includes(raw)
          ? r.msg
          : "Código inválido o expirado. Los códigos de alpha empiezan por PERS-."
      );
    }
  };

  const already = acc.redeemedCodes.length > 0 ? acc.redeemedCodes.join(", ") : "—";

  return (
    <div
      style={{
        padding: "16px",
        borderRadius: "16px",
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <h3 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 700 }}>🎟️ Canjear código</h3>
      <p style={{ margin: "0 0 14px", fontSize: 13, color: "#9ca3af" }}>
        Canjea un código de alpha (empieza por <b>PERS-</b>) o el código diario del
        administrador para obtener <b>30 minutos sin pasos</b> en las descargas.
      </p>
      <p style={{ margin: "0 0 14px", fontSize: 13, color: "#9ca3af" }}>
        Códigos usados en esta cuenta: <b>{already}</b>
      </p>
      <form onSubmit={handle} style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Código (ej. PERS-A1B2C3D4)"
          style={{
            flex: 1,
            padding: "10px 14px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "#0b0c10",
            color: "#fff",
            fontSize: 14,
            textTransform: "uppercase",
          }}
        />
        <button
          disabled={busy}
          className="bounce-click"
          style={{
            padding: "10px 18px",
            borderRadius: 10,
            border: "none",
            background: "#facc15",
            color: "#000",
            fontWeight: 700,
            cursor: busy ? "wait" : "pointer",
            opacity: busy ? 0.7 : 1,
          }}
        >
          {busy ? "Canjeando..." : "Canjear"}
        </button>
      </form>
      {err && <p style={{ color: "#f87171", fontSize: 12, marginBottom: 8 }}>{err}</p>}
      {msg && <p style={{ color: "#34d399", fontSize: 12, marginBottom: 8 }}>{msg}</p>}
    </div>
  );
}
