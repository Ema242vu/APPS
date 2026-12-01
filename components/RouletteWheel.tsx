"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { loadAccount } from "@/lib/accounts";
import {
  ROULETTE_GIFT,
  ROULETTE_GIFT_EVERY,
  ROULETTE_MIN,
  ROULETTE_NOTHING_ODDS,
  ROULETTE_PRIZE_LIST,
  ROULETTE_SEGMENTS,
} from "@/lib/roulette-constants";

type Props = {
  alphaLink: string;
};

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
/* Formatea porcentajes en español (2,5%). */
const pct = (value: number) => value.toLocaleString("es-ES");

export default function RouletteWheel({ alphaLink }: Props) {
  const [acc] = useState(() => loadAccount());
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
  const resultRef = useRef<HTMLDivElement | null>(null);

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
      /* sin datos: el usuario puede escribir su código */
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
        /* sin datos: el usuario puede escribir su código */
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
        const ref = typeof document !== "undefined" ? document.referrer : "";
        const res = await fetch("/api/roulette/code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: account.username,
            accountId: account.id,
            profilePhoto: account.profilePhoto,
            ref,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !data?.code) return;
        setCode(String(data.code));
        setNotice("¡Código conseguido! Ya puedes girar la ruleta.");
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
      setError("Escribe el código que te dio alpha para girar.");
      return;
    }

    setError(null);
    setNotice(null);
    setSpinning(true);
    setResult(null);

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

      /* La animación dura ~4 s; el premio ya está decided en el servidor. */
      const target = rotation + 360 * 5 + (360 - (index * SEGMENT_ANGLE + SEGMENT_ANGLE / 2));
      setRotation(target);

      setTimeout(() => {
        setResult(spinData);
        setSpins(Number(spinData.spins) || 0);
        setNextGiftIn(Number(spinData.nextGiftIn) || ROULETTE_GIFT_EVERY);
        setSpinning(false);
        setCode("");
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
            1 código de alpha = 1 giro. Cada premio tiene un{" "}
            {pct(ROULETTE_PRIZE_LIST[0]?.odds ?? 0)}% de probabilidad y el{" "}
            {pct(ROULETTE_NOTHING_ODDS)}% de los giros son nada.
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              justifyContent: "center",
              marginTop: 10,
            }}
          >
            {ROULETTE_PRIZE_LIST.map((p) => (
              <span
                key={p.label}
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: 20,
                  background: `${p.color}22`,
                  color: p.color,
                  border: `1px solid ${p.color}55`,
                }}
              >
                {p.label} · {p.odds}%
              </span>
            ))}
          </div>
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
        <div style={{ position: "relative", width: "100%", maxWidth: 340, margin: "0 auto" }}>
          <div
            style={{
              position: "absolute",
              top: -6,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 3,
              width: 0,
              height: 0,
              borderLeft: "14px solid transparent",
              borderRight: "14px solid transparent",
              borderTop: "26px solid #0f172a",
              filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.35))",
            }}
          />
          <div
            style={{
              borderRadius: "50%",
              overflow: "hidden",
              border: "8px solid #0f172a",
              boxShadow: "0 10px 30px rgba(15,23,42,0.25)",
              transform: `rotate(${rotation}deg)`,
              transition: spinning
                ? "transform 4s cubic-bezier(0.15, 0.9, 0.2, 1)"
                : "transform 0.2s ease-out",
            }}
          >
            <svg viewBox="0 0 200 200" width="100%" style={{ display: "block" }}>
              {sectors.map((s, i) => (
                <g key={i}>
                  <path d={s.d} fill={s.seg.color} stroke="#0f172a" strokeWidth="0.6" />
                  {s.seg.kind !== "nada" && (
                    <text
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
                  )}
                </g>
              ))}
              <circle cx="100" cy="100" r="16" fill="#0f172a" />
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
          </div>
        </div>

        {/* Código + botón girar */}
        <div
          style={{
            marginTop: 18,
            padding: 16,
            borderRadius: 16,
            backgroundColor: C.card,
            border: `1px solid ${C.border}`,
          }}
        >
          <label
            style={{
              display: "block",
              fontSize: 12,
              fontWeight: 700,
              color: C.muted,
              marginBottom: 6,
            }}
          >
            CÓDIGO DE ALPHA (1 código = 1 giro)
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="PERS-XXXXXXX"
              disabled={spinning}
              style={{
                flex: 1,
                minWidth: 0,
                padding: "12px 14px",
                borderRadius: 12,
                border: `1px solid ${C.border}`,
                background: "#ffffff",
                color: C.text,
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: "1px",
                textTransform: "uppercase",
              }}
            />
            <button
              onClick={spin}
              disabled={spinning}
              className="bounce-click"
              style={{
                padding: "12px 20px",
                borderRadius: 12,
                border: "none",
                background: spinning ? "#94a3b8" : C.green,
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 15,
                cursor: spinning ? "wait" : "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {spinning ? "Girando..." : "🎡 Girar"}
            </button>
          </div>

          {!code && (
            <a
              href="/api/roulette/go"
              className="bounce-click"
              style={{
                display: "block",
                marginTop: 12,
                padding: "12px 16px",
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
          )}

          {notice && (
            <p style={{ color: "#16a34a", fontSize: 12, fontWeight: 700, margin: "10px 0 0 0" }}>
              {notice}
            </p>
          )}
          {error && (
            <p style={{ color: "#dc2626", fontSize: 12, fontWeight: 700, margin: "10px 0 0 0" }}>
              {error}
            </p>
          )}
        </div>

        {/* Resultado */}
        <div ref={resultRef} style={{ marginTop: 16 }}>
          {result && (
            <div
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
                    style={{
                      margin: "12px 0 8px 0",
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
          Cada código de alpha da 1 giro y 30 minutos de acceso directo extra en{" "}
          <b>Cuenta → Códigos</b>.
          <br />
          <a href={alphaLink} target="_blank" rel="noopener noreferrer" style={{ color: C.green }}>
            Abrir el link de alpha
          </a>
        </p>
      </div>
    </div>
  );
}
