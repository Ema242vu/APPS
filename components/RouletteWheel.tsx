"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { loadAccount } from "@/lib/accounts";
import { useAccount } from "@/lib/use-account";
import {
  ROULETTE_GIFT,
  ROULETTE_GIFT_EVERY,
  ROULETTE_MIN,
  ROULETTE_SEGMENTS,
} from "@/lib/roulette-constants";

type Prize = {
  code: string;
  label: string;
  kind: "nada" | "robux" | "diamantes" | "regalo";
  amount: number;
  spins: number;
  createdAt: number;
};

type SpinResult = {
  index: number;
  prize: { kind: string; amount: number; label: string; code: string | null };
  spins: number;
  nextGiftIn: number;
  gift: { label: string; code: string } | null;
};

const C = {
  bg: "#ffffff",
  card: "#f8fafc",
  border: "#e2e8f0",
  text: "#1e293b",
  muted: "#64748b",
  green: "#22c55e",
  greenDark: "#16a34a",
  gold: "#facc15",
};

const SEGMENT_ANGLE = 360 / ROULETTE_SEGMENTS.length;
/* Con muchos sectores el texto tiene que ser más pequeño para no solaparse. */
const LABEL_FONT_SIZE = ROULETTE_SEGMENTS.length > 24 ? 6 : 7.5;

/* Bombillas del marco: 24 puntos alrededor de la ruleta. */
const BULBS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2 - Math.PI / 2;
  return {
    x: 100 + 96 * Math.cos(angle),
    y: 100 + 96 * Math.sin(angle),
  };
});

export default function RouletteWheel() {
  const { account: acc, ready } = useAccount();
  const [code, setCode] = useState("");
  const [spins, setSpins] = useState(0);
  const [nextGiftIn, setNextGiftIn] = useState(ROULETTE_GIFT_EVERY);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [winIndex, setWinIndex] = useState<number | null>(null);
  const [confetti, setConfetti] = useState<
    { id: number; left: number; color: string; delay: number; duration: number }[]
  >([]);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);

  /* Sectors de la ruleta (SVG) */
  const sectors = useMemo(() => {
    const r = 92;
    const cx = 100;
    const cy = 100;
    return ROULETTE_SEGMENTS.map((seg, i) => {
      const start = (i * SEGMENT_ANGLE - 90) * (Math.PI / 180);
      const end = ((i + 1) * SEGMENT_ANGLE - 90) * (Math.PI / 180);
      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cy + r * Math.sin(end);
      const lx = cx + 62 * Math.cos((start + end) / 2);
      const ly = cy + 62 * Math.sin((start + end) / 2);
      /* Ángulo del sector medido desde arriba (0 = arriba, sentido horario). */
      const theta = i * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
      /* En la mitad izquierda se gira el texto para que se lea derecho. */
      const rot = theta > 90 && theta < 270 ? theta + 90 : theta - 90;
      return {
        seg,
        d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`,
        lx,
        ly,
        rot,
      };
    });
  }, []);

  /* Estado inicial + código disponible. */
  /* Refresca el estado (giros, premios, código disponible). */
  const refreshState = useCallback(async () => {
    const account = loadAccount();
    if (!account) return;
    try {
      const res = await fetch(`/api/roulette/state?user=${encodeURIComponent(account.username)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setSpins(Number(data?.spins) || 0);
      setNextGiftIn(Number(data?.nextGiftIn) || ROULETTE_GIFT_EVERY);
      setPrizes(Array.isArray(data?.prizes) ? data.prizes : []);
      if (data?.code) setCode(String(data.code));
    } catch {
      /* sin datos: se muestra el botón para conseguir el código */
    }
  }, []);

  useEffect(() => {
    const account = loadAccount();
    if (!account) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/roulette/state?user=${encodeURIComponent(account.username)}`,
          { cache: "no-store" }
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        setSpins(Number(data?.spins) || 0);
        setNextGiftIn(Number(data?.nextGiftIn) || ROULETTE_GIFT_EVERY);
        setPrizes(Array.isArray(data?.prizes) ? data.prizes : []);
        if (data?.code) setCode(String(data.code));
      } catch {
        /* sin datos: se muestra el botón para conseguir el código */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  /* Si vuelve de alpha, pide un código nuevo con el pase de la cookie. */
  useEffect(() => {
    const account = loadAccount();
    if (!account) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/roulette/code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: account.username,
            accountId: account.id,
            profilePhoto: account.profilePhoto,
          }),
        });
        if (!res.ok) {
          /* Si le falta tiempo de anuncios, se le avisa (el tiempo se
             va sumando entre visitas). */
          const data = await res.json().catch(() => null);
          if (!cancelled && data?.reason === "too_fast") {
            setError(String(data.error || "Te falta ver los anuncios."));
          }
          return;
        }
        const data = await res.json();
        if (cancelled || !data?.code) return;
        setCode(String(data.code));
        setNotice("¡Código conseguido! Ya puedes girar la ruleta.");
        /* Que el código recién entregado quede a la vista. */
        setTimeout(() => {
          if (!cancelled) codeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 250);
      } catch {
        /* sin pase: se muestra el botón de los anuncios */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  /* Gira la ruleta. */
  const spin = async () => {
    if (spinning) return;
    const account = loadAccount();
    if (!account) {
      setError("Crea tu cuenta en Cuenta para girar y ganar premios.");
      return;
    }
    const used = code.trim().toUpperCase();
    if (!used) {
      setError("Consigue tu código viendo los anuncios de alpha (botón de arriba).");
      return;
    }

    setError(null);
    setNotice(null);
    setSpinning(true);
    setResult(null);
    setWinIndex(null);
    setConfetti([]);

    try {
      const res = await fetch("/api/roulette/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: used, username: account.username }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "No se pudo girar la ruleta.");
        setSpinning(false);
        return;
      }

      const spinData = data as SpinResult;
      const index = Number(spinData.index) || 0;

      /* La animación dura ~4 s; el premio ya está decidido en el servidor.
         La rotación final debe ser ≡ -(índice * ángulo + ángulo/2) (mod 360)
         para que el puntero caiga EXACTAMENTE en el sector del premio. */
      const desired = -((index * SEGMENT_ANGLE + SEGMENT_ANGLE / 2) % 360);
      const current = ((rotation % 360) + 360) % 360;
      let delta = desired - current;
      while (delta <= 0) delta += 360;
      const target = rotation + 360 * 5 + delta;

      setRotation(target);

      setTimeout(() => {
        setResult(spinData);
        /* El sector ganador se resalta al terminar el giro. */
        setWinIndex(index);
        setSpins(Number(spinData.spins) || 0);
        setNextGiftIn(Number(spinData.nextGiftIn) || ROULETTE_GIFT_EVERY);
        setSpinning(false);
        setCode("");

        /* Confeti si hubo premio. */
        if (spinData.prize?.kind !== "nada") {
          const colors = ["#facc15", "#22c55e", "#38bdf8", "#f472b6", "#a855f7", "#fb923c"];
          setConfetti(
            Array.from({ length: 22 }, (_, i) => ({
              id: i,
              left: Math.random() * 100,
              color: colors[i % colors.length],
              delay: Math.random() * 0.6,
              duration: 1.5 + Math.random() * 1.1,
            }))
          );
        }

        refreshState();
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 4000);
    } catch {
      setError("No se pudo girar la ruleta. Inténtalo de nuevo.");
      setSpinning(false);
    }
  };

  const copy = async (value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(null), 2000);
    } catch {}
  };

  if (!ready) {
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
        <div style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
          <h1 style={{ fontSize: "22px", fontWeight: 800 }}>🎡 Ruleta de premios</h1>
          <p style={{ fontSize: "14px", color: C.muted }}>Cargando…</p>
        </div>
      </div>
    );
  }

  if (!acc) {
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
        <div style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
          <h1 style={{ fontSize: "22px", fontWeight: 800 }}>🎡 Ruleta de premios</h1>
          <p style={{ fontSize: "14px", color: C.muted }}>
            Crea tu cuenta en <b>Cuenta</b> para girar la ruleta y ganar Robux y
            diamantes.
          </p>
          <Link
            href="/cuenta"
            className="bounce-click"
            style={{
              display: "inline-block",
              marginTop: 12,
              padding: "12px 20px",
              borderRadius: 12,
              background: C.gold,
              color: "#000",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            Ir a Cuenta
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: C.bg,
        color: C.text,
        fontFamily: "Inter, system-ui, sans-serif",
        padding: "18px 14px 60px",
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
            marginBottom: 16,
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

        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div
            style={{
              display: "inline-block",
              backgroundColor: C.gold,
              color: "#000",
              fontSize: "11px",
              fontWeight: 700,
              padding: "4px 14px",
              borderRadius: "20px",
              marginBottom: 10,
            }}
          >
            🎁 RULETA DE PREMIOS
          </div>
          <h1 style={{ fontSize: "22px", fontWeight: 800, margin: 0 }}>
            Gana Robux y diamantes
          </h1>
          <p style={{ fontSize: "13px", color: C.muted, margin: "6px 0 0 0" }}>
            1 código de alpha = 1 giro. ¡Los premios son raresimos, mucha
            suerte!
          </p>
          <p
            style={{
              fontSize: 12,
              color: "#92400e",
              background: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: 12,
              padding: "8px 12px",
              margin: "10px 0 0 0",
              display: "inline-block",
            }}
          >
            💡 Para canjear: mínimo <b>{ROULETTE_MIN.robux} Robux</b> o{" "}
            <b>{ROULETTE_MIN.diamantes} Diamantes</b> (los premios pequeños los
            vas sumando)
          </p>
        </div>

        {/* Ruleta */}
        <div
          style={{
            position: "relative",
            width: "100%",
            maxWidth: 340,
            margin: "0 auto",
          }}
          className={spinning ? "" : "spin-hint"}
        >
          {/* Marco con bombillas */}
          <div
            style={{
              position: "absolute",
              inset: -14,
              borderRadius: "50%",
              pointerEvents: "none",
              zIndex: 2,
            }}
          >
            <svg viewBox="0 0 200 200" width="100%" height="100%">
              {BULBS.map((b, i) => (
                <circle
                  key={i}
                  cx={b.x}
                  cy={b.y}
                  r="2.6"
                  fill="#fde68a"
                  className="bulb"
                  style={{ animationDelay: `${(i % 6) * 0.16}s` }}
                />
              ))}
            </svg>
          </div>

          {/* Puntero */}
          <div
            className="pointer-bob"
            style={{
              position: "absolute",
              top: -14,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 4,
              width: 0,
              height: 0,
              borderLeft: "6px solid transparent",
              borderRight: "6px solid transparent",
              borderTop: "22px solid #facc15",
              filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.45))",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: -16,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 4,
              width: 14,
              height: 14,
              borderRadius: "50%",
              background: "radial-gradient(circle at 35% 30%, #fff7cc, #facc15 60%, #b45309)",
              boxShadow: "0 0 12px rgba(250,204,21,0.8)",
              pointerEvents: "none",
            }}
          />

          <div
            style={{
              position: "relative",
              borderRadius: "50%",
              overflow: "hidden",
              border: "8px solid #0f172a",
              boxShadow:
                "0 0 0 3px rgba(250,204,21,0.55), 0 14px 38px rgba(15,23,42,0.35)",
              transform: `rotate(${rotation}deg)`,
              transition: spinning
                ? "transform 4s cubic-bezier(0.15, 0.9, 0.2, 1)"
                : "transform 0.2s ease-out",
            }}
          >
            <svg viewBox="0 0 200 200" width="100%" style={{ display: "block" }}>
              {/* Primero todos los sectores... */}
              {sectors.map((s, i) => (
                <path
                  key={`p-${i}`}
                  d={s.d}
                  fill={s.seg.color}
                  stroke="#0f172a"
                  strokeWidth="0.6"
                />
              ))}
              {/* ...y después los textos, para que ningún sector los tape. */}
              {sectors.map((s, i) =>
                s.seg.kind !== "nada" ? (
                  <text
                    key={`t-${i}`}
                    x={s.lx}
                    y={s.ly}
                    transform={`rotate(${s.rot} ${s.lx} ${s.ly})`}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#ffffff"
                    fontSize={LABEL_FONT_SIZE}
                    fontWeight="700"
                  >
                    {s.seg.label}
                  </text>
                ) : null
              )}
              {/* Sector ganador resaltado */}
              {winIndex !== null && sectors[winIndex] && (
                <path
                  d={sectors[winIndex].d}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="3"
                  className="win-sector"
                />
              )}
              {/* Centro */}
              <circle cx="100" cy="100" r="17" fill="#0f172a" stroke="#facc15" strokeWidth="2" />
              <text
                x="100"
                y="100"
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#facc15"
                fontSize="9"
                fontWeight="800"
              >
                GIRA
              </text>
            </svg>
            {/* Brillo de cristal sobre la ruleta */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                background:
                  "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.22), rgba(255,255,255,0) 45%), radial-gradient(circle at 70% 85%, rgba(0,0,0,0.35), rgba(0,0,0,0) 55%)",
              }}
            />
          </div>

          {/* Confeti */}
          {confetti.length > 0 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                overflow: "visible",
                zIndex: 5,
              }}
            >
              {confetti.map((p) => (
                <span
                  key={p.id}
                  className="confetti"
                  style={{
                    left: `${p.left}%`,
                    background: p.color,
                    animationDelay: `${p.delay}s`,
                    animationDuration: `${p.duration}s`,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Código + botón girar */}
        <div
          ref={codeRef}
          style={{
            marginTop: 18,
            padding: 16,
            borderRadius: 16,
            backgroundColor: C.card,
            border: `1px solid ${C.border}`,
          }}
        >
          {code ? (
            <>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <p style={{ margin: 0, fontSize: 12, fontWeight: 800, color: C.greenDark }}>
                  ✅ ¡Código conseguido!
                </p>
                <span style={{ fontSize: 11, color: C.muted }}>1 código = 1 giro</span>
              </div>

              <div
                className="pop-in"
                style={{
                  padding: "16px 14px",
                  borderRadius: 14,
                  background: "#f0fdf4",
                  border: "1px solid #86efac",
                  textAlign: "center",
                  marginBottom: 12,
                }}
              >
                <p
                  style={{
                    margin: "0 0 6px 0",
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: 1.2,
                    color: C.muted,
                  }}
                >
                  TU CÓDIGO DE GIRO
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: 21,
                    fontWeight: 800,
                    letterSpacing: 2,
                    color: C.text,
                    wordBreak: "break-all",
                  }}
                >
                  {code}
                </p>
                <p style={{ margin: "8px 0 0 0", fontSize: 11, color: C.muted, lineHeight: 1.5 }}>
                  Lo pone el sistema solo: no hace falta escribirlo ni copiarlo.
                </p>
              </div>

              <button
                onClick={spin}
                disabled={spinning}
                className={`bounce-click ${spinning ? "spin-pulse" : ""}`}
                style={{
                  width: "100%",
                  padding: "14px 20px",
                  borderRadius: 12,
                  border: "none",
                  background: spinning ? "#94a3b8" : C.green,
                  color: "#ffffff",
                  fontWeight: 800,
                  fontSize: 16,
                  cursor: spinning ? "wait" : "pointer",
                }}
              >
                {spinning ? "Girando..." : "🎡 Girar la ruleta"}
              </button>
            </>
          ) : (
            <>
              <p
                style={{
                  margin: "0 0 10px 0",
                  fontSize: 13,
                  fontWeight: 700,
                  color: C.text,
                  textAlign: "center",
                }}
              >
                🎟️ Consigue tu código de giro
              </p>
              <a
                href="/api/roulette/go"
                className="bounce-click"
                style={{
                  display: "block",
                  padding: "13px 16px",
                  borderRadius: 12,
                  background: "linear-gradient(135deg, #facc15, #f59e0b)",
                  color: "#000",
                  fontWeight: 800,
                  fontSize: 14,
                  textDecoration: "none",
                  textAlign: "center",
                }}
              >
                🎬 Ver anuncios y conseguir un código
              </a>
              <p
                style={{
                  fontSize: 11,
                  color: C.muted,
                  margin: "10px 0 0 0",
                  textAlign: "center",
                  lineHeight: 1.5,
                }}
              >
                Igual que en el ranking: ves los anuncios de alpha y el código
                aparece aquí solo. El tiempo se va sumando entre visitas.
              </p>
            </>
          )}

          {notice && (
            <p style={{ color: "#16a34a", fontSize: 12, fontWeight: 700, margin: "10px 0 0 0" }}>
              {notice}
            </p>
          )}
          {error && (
            <>
              <p style={{ color: "#dc2626", fontSize: 12, fontWeight: 700, margin: "10px 0 0 0" }}>
                {error}
              </p>
              {error.includes("faltan") && (
                <p style={{ color: C.muted, fontSize: 11, margin: "6px 0 0 0", lineHeight: 1.5 }}>
                  El tiempo de los anuncios <b>se va sumando</b>: míralos otra vez
                  hasta completar el tiempo total.
                </p>
              )}
            </>
          )}
        </div>

        {/* Resultado */}
        <div ref={resultRef} style={{ marginTop: 16 }}>
          {result && (
            <div
              className="pop-in"
              style={{
                padding: 20,
                borderRadius: 18,
                textAlign: "center",
                backgroundColor:
                  result.prize.kind === "nada" ? "#f1f5f9" : "#f0fdf4",
                border:
                  result.prize.kind === "nada"
                    ? `1px solid ${C.border}`
                    : "2px solid #86efac",
              }}
            >
              <p style={{ fontSize: 12, fontWeight: 700, color: C.muted, margin: "0 0 6px 0" }}>
                {result.prize.kind === "nada" ? "SIN PREMIO" : "¡PREMIO!"}
              </p>
              <p
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  margin: 0,
                  color: result.prize.kind === "nada" ? C.muted : "#15803d",
                }}
              >
                {result.prize.label}
              </p>
              {result.prize.code && (
                <>
                  <p
                    className="code-shine"
                    style={{
                      margin: "12px 0 8px 0",
                      padding: "8px 10px",
                      borderRadius: 10,
                      background: "rgba(255,255,255,0.75)",
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: 16,
                      fontWeight: 700,
                      letterSpacing: "1px",
                      wordBreak: "break-all",
                    }}
                  >
                    {result.prize.code}
                  </p>
                  <button
                    onClick={() => copy(result.prize.code!)}
                    className="bounce-click"
                    style={{
                      padding: "10px 18px",
                      borderRadius: 10,
                      border: "none",
                      background: copied === result.prize.code ? C.greenDark : C.green,
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    {copied === result.prize.code ? "✓ Copiado" : "📋 Copiar código"}
                  </button>
                </>
              )}

              {result.gift && (
                <div
                  style={{
                    marginTop: 16,
                    padding: 14,
                    borderRadius: 14,
                    background: "linear-gradient(135deg, #facc15, #f59e0b)",
                    color: "#000",
                  }}
                >
                  <p style={{ fontSize: 13, fontWeight: 800, margin: "0 0 6px 0" }}>
                    🎊 REGALO GARANTIZADO
                  </p>
                  <p style={{ fontSize: 18, fontWeight: 800, margin: "0 0 6px 0" }}>
                    {result.gift.label}
                  </p>
                  <p
                    style={{
                      margin: "0 0 8px 0",
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: 15,
                      fontWeight: 700,
                      wordBreak: "break-all",
                    }}
                  >
                    {result.gift.code}
                  </p>
                  <button
                    onClick={() => copy(result.gift!.code)}
                    className="bounce-click"
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "none",
                      background: "#000",
                      color: "#facc15",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    {copied === result.gift!.code ? "✓ Copiado" : "📋 Copiar regalo"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Progreso al regalo */}
        <div
          style={{
            marginTop: 16,
            padding: 16,
            borderRadius: 16,
            backgroundColor: C.card,
            border: `1px solid ${C.border}`,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 700 }}>
              🎁 Regalo garantizado en {nextGiftIn} giros
            </span>
            <span style={{ fontSize: 12, color: C.muted, fontWeight: 700 }}>
              {spins} giros
            </span>
          </div>
          <div
            style={{
              height: 10,
              borderRadius: 6,
              background: "#e2e8f0",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${Math.min(100, (spins % ROULETTE_GIFT_EVERY) * (100 / ROULETTE_GIFT_EVERY))}%`,
                background: "linear-gradient(90deg, #facc15, #f59e0b)",
                transition: "width 0.4s ease-out",
              }}
            />
          </div>
          <p style={{ fontSize: 11, color: C.muted, margin: "8px 0 0 0" }}>
            Cada {ROULETTE_GIFT_EVERY} giros te toca un regalo:{" "}
            {ROULETTE_GIFT.label} (el servidor sortea cuál te toca).
          </p>
        </div>

        {/* Premios ganados */}
        {prizes.length > 0 && (
          <div
            style={{
              marginTop: 16,
              padding: 16,
              borderRadius: 16,
              backgroundColor: C.card,
              border: `1px solid ${C.border}`,
            }}
          >
            <h3 style={{ margin: "0 0 4px 0", fontSize: 14, fontWeight: 700 }}>
              🏆 Tus premios
            </h3>
            <p style={{ margin: "0 0 10px 0", fontSize: 11, color: C.muted }}>
              Para canjearlos hacen falta {ROULETTE_MIN.robux} Robux o{" "}
              {ROULETTE_MIN.diamantes} Diamantes como mínimo (los pequeños los
              vas sumando). Envía el código al admin y te lo entregamos.
            </p>
            {prizes.map((p) => (
              <div
                key={p.code}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "8px 0",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>{p.label}</p>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 11,
                      color: C.muted,
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      wordBreak: "break-all",
                    }}
                  >
                    {p.code}
                  </p>
                </div>
                <button
                  onClick={() => copy(p.code)}
                  className="bounce-click"
                  style={{
                    flexShrink: 0,
                    padding: "7px 12px",
                    borderRadius: 9,
                    border: "none",
                    background: copied === p.code ? C.greenDark : "#e2e8f0",
                    color: copied === p.code ? "#fff" : C.text,
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {copied === p.code ? "✓" : "Copiar"}
                </button>
              </div>
            ))}
          </div>
        )}

        <p
          style={{
            textAlign: "center",
            fontSize: 11,
            color: C.muted,
            marginTop: 18,
            lineHeight: 1.5,
          }}
        >
          Cada código de alpha da 1 giro. El código de la ruleta es{" "}
          <b>independiente</b> del que da puntos en el ranking.
          <br />
          Sólo cuenta el botón de los anuncios: el tiempo se acumula entre
          visitas.
        </p>
      </div>
    </div>
  );
}
