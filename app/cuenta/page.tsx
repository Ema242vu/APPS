"use client";

import { useState } from "react";
import Link from "next/link";
import {
  isSkipActive,
  remainingSkipMinutes,
  grantSkip,
} from "@/lib/accounts";
import { useAccount } from "@/lib/use-account";
import AuthForm from "@/components/AuthForm";
import ProfileEditor from "@/components/ProfileEditor";
import CodeRedeem from "@/components/CodeRedeem";
import StepRuleta from "@/components/StepRuleta";
import SkipBanner from "@/components/SkipBanner";

export default function CuentaPage() {
  const [tab, setTab] = useState<"perfil" | "codigos" | "ruleta">("perfil");
  const { account: acc, ready, refresh } = useAccount();

  const active = isSkipActive(acc);
  const mins = active ? remainingSkipMinutes(acc!) : 0;

  const handleShortlinks = () => {
    if (!acc) return;
    grantSkip(acc, 30);
    refresh();
  };

  if (!ready) {
    return (
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "40px 16px", textAlign: "center", color: "#9ca3af" }}>
        Cargando cuenta…
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 120px" }}>
      <SkipBanner />

      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        {[
          { key: "perfil", label: "Perfil" },
          { key: "codigos", label: "Códigos" },
          { key: "ruleta", label: "Ruleta" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as "perfil" | "codigos" | "ruleta")}
            className="bounce-click"
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              border: `1px solid ${tab === t.key ? "#facc15" : "rgba(255,255,255,0.12)"}`,
              background: tab === t.key ? "#facc15" : "transparent",
              color: tab === t.key ? "#000" : "#fff",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "perfil" && (
        <>
          <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 700 }}>
            👤 Tu cuenta
          </h2>
          {!acc ? (
            <AuthForm onReady={refresh} />
          ) : (
            <>
              <p style={{ margin: "0 0 14px", fontSize: 13, color: "#9ca3af" }}>
                {acc.username} • Creada{" "}
                {new Date(acc.createdAt).toLocaleDateString("es-ES", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
              <p style={{ margin: "0 0 14px", fontSize: 13, color: "#9ca3af" }}>
                📥 Descargas: <b>{acc.downloads || 0}</b>
              </p>
              <ProfileEditor />
              {active && (
                <div
                  style={{
                    marginTop: 14,
                    padding: 12,
                    borderRadius: 10,
                    background: "rgba(34,197,94,0.1)",
                    border: "1px solid rgba(34,197,94,0.3)",
                    color: "#34d399",
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  ⚡ Acceso directo activo: te quedan{" "}
                  <b>{mins} min</b> sin pasos en las descargas.
                </div>
              )}
            </>
          )}
        </>
      )}

      {tab === "codigos" && (
        <>
          <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 700 }}>
            🎟️ Códigos
          </h2>
          <CodeRedeem />
          <div
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 10,
              background: "rgba(250,204,21,0.08)",
              border: "1px solid rgba(250,204,21,0.2)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 700 }}>
              🎁 Generar código
            </h3>
            <p style={{ margin: "0 0 10px", fontSize: 13, color: "#9ca3af" }}>
              Entra por el link de alpha para ver los anuncios (todos los pasos)
              y recibir un código nuevo de un solo uso. Después escríbelo en{" "}
              <b>Ranking → Canjear código</b> para sumar los puntos del código
              (2 normal, 3 o 4 especial).
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a
                href="/api/codes/go"
                className="bounce-click"
                style={{
                  display: "inline-block",
                  padding: "10px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "#facc15",
                  color: "#000",
                  fontWeight: 700,
                  fontSize: 13,
                  textDecoration: "none",
                }}
              >
                Ir al generador (2 pts)
              </a>
              <a
                href="/api/codes/go?method=bonus"
                className="bounce-click"
                style={{
                  display: "inline-block",
                  padding: "10px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "#a855f7",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 13,
                  textDecoration: "none",
                }}
              >
                ⭐ Código especial (3-4 pts)
              </a>
            </div>
          </div>
          <div
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 10,
              background: "rgba(168,85,247,0.10)",
              border: "1px solid rgba(168,85,247,0.25)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 700 }}>
              🎡 Ruleta de premios
            </h3>
            <p style={{ margin: "0 0 10px", fontSize: 13, color: "#9ca3af" }}>
              Gira la ruleta con tus códigos de alpha y gana Robux y diamantes.
              Cada 250 giros te toca un regalo garantizado.
            </p>
            <Link
              href="/ruleta"
              className="bounce-click"
              style={{
                display: "inline-block",
                padding: "10px 16px",
                borderRadius: 10,
                border: "none",
                background: "linear-gradient(135deg, #a855f7, #6366f1)",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: 13,
                textDecoration: "none",
              }}
            >
              Ir a la ruleta
            </Link>
          </div>
          <div
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 10,
              background: "rgba(250,204,21,0.08)",
              border: "1px solid rgba(250,204,21,0.2)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 700 }}>
              🔗 Completaste 2 enlaces de ShortLinks
            </h3>
            <p style={{ margin: "0 0 10px", fontSize: 13, color: "#9ca3af" }}>
              Si ya abriste y completaste los 2 pasos de acortamiento, actívalo
              aquí para obtener{" "}
              <b>30 minutos sin pasos</b> en todas las descargas.
            </p>
            <button
              onClick={handleShortlinks}
              className="bounce-click"
              style={{
                width: "100%",
                padding: "12px",
                borderRadius: 10,
                border: "none",
                background: "#facc15",
                color: "#000",
                fontWeight: 700,
                cursor: "pointer",
                fontSize: 15,
              }}
            >
              Activar 30 min sin pasos
            </button>
          </div>
        </>
      )}

      {tab === "ruleta" && (
        <>
          <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 700 }}>
            🎰 Ruleta
          </h2>
          <StepRuleta />
        </>
      )}

      <div style={{ marginTop: 24, textAlign: "center" }}>
        <Link
          href="/"
          className="bounce-click"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "10px 16px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.12)",
            color: "#facc15",
            textDecoration: "none",
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          ← Volver a la tienda
        </Link>
      </div>
    </div>
  );
}
