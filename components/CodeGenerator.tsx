"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount } from "@/lib/use-account";

type State = "loading" | "ready" | "generating" | "done" | "expired" | "error";

const C = {
  bg: "#ffffff",
  card: "#f8fafc",
  border: "#e2e8f0",
  text: "#1e293b",
  muted: "#64748b",
  green: "#22c55e",
  greenDark: "#16a34a",
  yellow: "#facc15",
};

export default function CodeGenerator() {
  const router = useRouter();
  const { account: acc, ready } = useAccount();
  const [state, setState] = useState<State>("loading");
  const [code, setCode] = useState<string | null>(null);
  const [points, setPoints] = useState(0);
  const [campaign, setCampaign] = useState<"normal" | "bonus">("normal");
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [copied, setCopied] = useState(false);
  const requestedRef = useRef(false);

  /* Pide el pase de alpha y genera el código (una sola vez por visita). */
  const generate = useCallback(async () => {
    if (requestedRef.current) return;
    requestedRef.current = true;

    if (!acc) {
      setState("error");
      setReason("no_account");
      setError("Inicia sesión en Cuenta con tu contraseña para generar códigos.");
      requestedRef.current = false;
      return;
    }

    setState("generating");
    setError(null);
    setReason(null);

    try {
      /* El pase de alpha llega en la cookie httpOnly que dejó
         /api/codes/go (botón → alpha → aquí). El pase sólo vale si
         el usuario acumuló los 39 segundos de anuncios.
         El referer se manda como respaldo para quien llega directo
         desde uno de los links permitidos de alpha. */
      const ref = typeof document !== "undefined" ? document.referrer : "";
      const res = await fetch("/api/codes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ ref }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        /* Pase de la ruleta: los links de alpha vuelven a /codigos,
           así que se le manda a /ruleta para que reciba su código de
           giro (sin gastar el pase). */
        if (data?.redirect) {
          router.replace(String(data.redirect));
          return;
        }
        const reason = res.status === 401 ? "no_account" : String(data?.reason || "invalid");
        setReason(reason);
        throw new Error(
          data?.error || "No se pudo generar el código. Vuelve a entrar por el link de alpha."
        );
      }

      const data = await res.json();
      setCode(data.code);
      setCampaign(data.campaign === "bonus" ? "bonus" : "normal");
      setPoints(Number(data.points) || 2);
      setState("done");
      setSecondsLeft(15);

      /* Si el código viene de una misión, redirigir automáticamente a /misiones con el código. */
      if (data.from === "misiones") {
        router.replace(`/misiones?code=${encodeURIComponent(data.code ?? "")}`);
        return;
      }
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : "No se pudo generar el código.");
    }
  }, [router, acc]);

  /* Espera a que el servidor confirme la sesión y genera una vez.
     Si ya hay cuenta, genera INMEDIATAMENTE (sin delay de 400ms) para que
     el código aparezca lo antes posible al volver de alpha. */
  useEffect(() => {
    if (!ready || requestedRef.current) return;
    const delay = acc ? 0 : 400; // Sin delay si ya hay cuenta
    const timer = setTimeout(() => generate(), delay);
    return () => clearTimeout(timer);
  }, [ready, acc, generate]);

  /* Si el usuario llega a esta página sin un pase válido (o sin cuenta),
     no le mostramos un error: le llevamos al ranking, que es donde están
     los botones para ver los anuncios. */
  useEffect(() => {
    if (state !== "error") return;
    if (reason !== "invalid" && reason !== "no_account") return;

    const timer = setTimeout(() => {
      router.replace("/ranking");
    }, 1200);

    return () => clearTimeout(timer);
  }, [state, reason, router]);

  /* Cuenta regresiva: en 15 s el código se oculta solo. */
  useEffect(() => {
    if (state !== "done") return;
    if (secondsLeft <= 0) return;

    const timer = setTimeout(() => {
      if (secondsLeft <= 1) {
        /* Se acaba el tiempo → el código desaparece de la pantalla. */
        setCode(null);
        setCopied(false);
        setState("expired");
      } else {
        setSecondsLeft((s) => s - 1);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [state, secondsLeft]);

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      /* Si el portapapeles falla, el código sigue visible para copiarlo. */
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: C.bg,
        color: C.text,
        fontFamily: "Inter, system-ui, sans-serif",
        padding: "20px 14px 60px",
      }}
    >
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        <Link
          href="/ranking"
          className="bounce-click"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            marginBottom: 18,
            padding: "8px 14px",
            borderRadius: 10,
            backgroundColor: "rgba(15,23,42,0.06)",
            color: C.muted,
            textDecoration: "none",
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          ← Volver al ranking
        </Link>

        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div
            style={{
              display: "inline-block",
              backgroundColor: C.yellow,
              color: "#000",
              fontSize: "11px",
              fontWeight: 700,
              padding: "4px 14px",
              borderRadius: "20px",
              marginBottom: 10,
            }}
          >
            {campaign === "bonus" ? "⭐ CÓDIGO ESPECIAL" : "🎁 CÓDIGO ALPHA"}
          </div>
          <h1 style={{ fontSize: "22px", fontWeight: 800, margin: 0 }}>
            Tu código de puntos
          </h1>
          <p style={{ fontSize: "13px", color: C.muted, margin: "6px 0 0 0" }}>
            {campaign === "bonus"
              ? "Código especial: vale 3 puntos, o 4 si tienes suerte."
              : "Genera tu código y llévalo al ranking para sumar tus puntos."}
          </p>
        </div>

        {/* Estado: generando */}
        {(state === "loading" || state === "generating") && (
          <div
            style={{
              backgroundColor: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: "18px",
              padding: "32px",
              textAlign: "center",
            }}
          >
            <p style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>
              ⏳ Generando tu código...
            </p>
            <p style={{ fontSize: "12px", color: C.muted, margin: "10px 0 0 0" }}>
              Esto toma un segundo.
            </p>
          </div>
        )}

        {/* Estado: código generado */}
        {state === "done" && code && (
          <>
            <div
              style={{
                backgroundColor: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: "18px",
                padding: "24px",
                textAlign: "center",
                marginBottom: "16px",
              }}
            >
              <p
                style={{
                  fontSize: "12px",
                  color: "#15803d",
                  fontWeight: 700,
                  margin: "0 0 10px 0",
                  textTransform: "uppercase",
                  letterSpacing: "0.6px",
                }}
              >
                Tu código
              </p>
              <p
                style={{
                  fontSize: "30px",
                  fontWeight: 800,
                  margin: "0 0 14px 0",
                  letterSpacing: "2px",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  wordBreak: "break-all",
                  /* No se puede seleccionar ni copiar a mano: la única
                     forma de llevarte el código es el botón. */
                  userSelect: "none",
                  WebkitUserSelect: "none",
                  pointerEvents: "none",
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                {code}
              </p>
              <button
                onClick={copy}
                className="bounce-click"
                style={{
                  padding: "10px 20px",
                  borderRadius: 10,
                  border: "none",
                  background: copied ? C.greenDark : C.green,
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                {copied ? "✓ Copiado" : "📋 Copiar código"}
              </button>
              <p style={{ fontSize: 11, color: C.muted, margin: "8px 0 0 0" }}>
                Después elige: en el ranking para sumar {points} puntos, o en las
                misiones diarias para avanzar la racha (no suma al ranking).
              </p>
            </div>

            <div
              style={{
                backgroundColor: "rgba(250,204,21,0.10)",
                border: "1px solid rgba(250,204,21,0.35)",
                borderRadius: "16px",
                padding: "16px",
                marginBottom: "16px",
              }}
            >
              <p style={{ fontSize: "14px", fontWeight: 700, margin: "0 0 6px 0" }}>
                ⭐ Elige dónde canjear este código de +{points} puntos
              </p>
              <p style={{ fontSize: "12px", color: C.muted, margin: "0 0 10px 0", lineHeight: 1.5 }}>
                En el ranking suma {points} puntos. En las misiones diarias el
                código avanza la racha (no suma al ranking).
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link
                  href={`/ranking?code=${encodeURIComponent(code ?? "")}`}
                  className="bounce-click"
                  style={{
                    display: "inline-block",
                    padding: "10px 16px",
                    borderRadius: 10,
                    background: "linear-gradient(135deg, #facc15, #f59e0b)",
                    color: "#000",
                    fontWeight: 800,
                    fontSize: 13,
                    textDecoration: "none",
                  }}
                >
                  🏆 Canjear en el ranking
                </Link>
                <Link
                  href={`/misiones?code=${encodeURIComponent(code ?? "")}`}
                  className="bounce-click"
                  style={{
                    display: "inline-block",
                    padding: "10px 16px",
                    borderRadius: 10,
                    background: "linear-gradient(135deg, #a855f7, #7c3aed)",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 13,
                    textDecoration: "none",
                  }}
                >
                  🔥 Completar misión diaria
                </Link>
              </div>
              <p style={{ fontSize: "12px", color: C.muted, margin: "12px 0 0 0", lineHeight: 1.5 }}>
                También puedes canjearlo en <b>Cuenta → Códigos</b> para obtener
                30 minutos de acceso directo extra.
                <br />
                Un código sólo se puede usar una vez: si lo canjeas en el
                ranking o en una misión, ya no servirá para lo otro.
              </p>
            </div>

            <div
              style={{
                backgroundColor: "#fffbeb",
                border: "2px solid #fde68a",
                borderRadius: "16px",
                padding: "18px",
                textAlign: "center",
                marginBottom: "16px",
              }}
            >
              <p style={{ fontSize: "14px", color: "#92400e", fontWeight: 700, margin: "0 0 6px 0" }}>
                ⏳ El código se oculta solo en{" "}
                <b style={{ fontSize: "20px" }}>{secondsLeft}s</b>
              </p>
              <p style={{ fontSize: "12px", color: "#a16207", margin: 0, lineHeight: 1.5 }}>
                Si te lo copiaste, pégalo en <b>Ranking → Canjear código</b>. Esta
                página da un solo código: para otro, vuelve al ranking y mira los
                anuncios otra vez.
              </p>
            </div>
          </>
        )}

        {/* Estado: el código se ocultó solo */}
        {state === "expired" && (
          <div
            style={{
              backgroundColor: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: "18px",
              padding: "24px",
              textAlign: "center",
              marginBottom: "16px",
            }}
          >
            <p style={{ fontSize: "15px", fontWeight: 700, margin: "0 0 8px 0" }}>
              ⏰ Tu código ya no está visible
            </p>
            <p style={{ fontSize: "13px", color: C.muted, margin: "0 0 14px 0", lineHeight: 1.5 }}>
              Se ocultó solo para que no se pueda reutilizar desde esta página.
              <br />
              Si lo copiaste, canjéalo en <b>Ranking → Canjear código</b>.
              <br />
              Esta página da un solo código: si lo necesitas otra vez, vuelve al
              ranking y mira los anuncios otra vez.
            </p>
            <Link
              href="/ranking"
              className="bounce-click"
              style={{
                display: "inline-block",
                marginTop: 6,
                padding: "12px 20px",
                borderRadius: 10,
                border: "none",
                background: C.green,
                color: "#ffffff",
                fontWeight: 700,
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              🏆 Volver al ranking
            </Link>
          </div>
        )}

        {/* Estado: error */}
        {state === "error" && (
          <div
            style={{
              backgroundColor: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: "18px",
              padding: "24px",
              textAlign: "center",
              marginBottom: "16px",
            }}
          >
            {reason === "invalid" || reason === "no_account" ? (
              <>
                <p style={{ fontSize: 15, fontWeight: 700, margin: "0 0 8px 0" }}>
                  ↩️ Te llevamos al ranking…
                </p>
                <p style={{ fontSize: "12px", color: C.muted, margin: "0 0 4px 0", lineHeight: 1.5 }}>
                  Allí están los botones para ver los anuncios y conseguir tu
                  código.
                </p>
              </>
            ) : (
              <>
                <p
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    margin: "0 0 8px 0",
                    color: reason === "too_fast" ? "#b45309" : "#dc2626",
                  }}
                >
                  {reason === "too_fast" ? "⏳" : "⚠️"} {error}
                </p>
                {reason === "too_fast" && (
                  <p style={{ fontSize: "12px", color: C.muted, margin: "0 0 4px 0", lineHeight: 1.5 }}>
                    El tiempo de los anuncios <b>se va sumando</b>: si esta vez han
                    salido rápido, míralos otra vez y el tiempo se suma hasta
                    completar el tiempo total.
                  </p>
                )}
                <Link
                  href="/ranking"
                  className="bounce-click"
                  style={{
                    display: "inline-block",
                    marginTop: 10,
                    padding: "12px 20px",
                    borderRadius: 10,
                    border: "none",
                    background: C.green,
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 14,
                    textDecoration: "none",
                  }}
                >
                  🏆 Ir al ranking a ver los anuncios
                </Link>
              </>
            )}
          </div>
        )}

        <div style={{ textAlign: "center", marginTop: 20 }}>
          <Link
            href="/ranking"
            style={{
              fontSize: "13px",
              color: C.muted,
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            ← Volver al ranking
          </Link>
        </div>
      </div>
    </div>
  );
}
