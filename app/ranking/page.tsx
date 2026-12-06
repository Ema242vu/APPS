"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import RankingIntro from "@/components/RankingIntro";
import RankingCountdown from "./RankingCountdown";
import styles from "./ranking.module.css";
import { useAccount } from "@/lib/use-account";
import {
  getPointEvents,
  getRanking,
  getUserRanking,
  type RankingPointEvent,
} from "@/lib/ranking";
import { formatPointTime, timeAgo } from "@/lib/time-format";
import { RANKING_POINTS_PER_WINDOW } from "@/lib/points-limit";

const AMBIENT_STARS = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 37 + 9) % 100,
  y: (i * 53 + 6) % 100,
  delay: (i % 7) * 0.55,
}));

export default function RankingPage() {
  const { account: acc, ready } = useAccount();
  const [ranking, setRanking] = useState<
    Array<{
      username: string;
      profilePhoto?: string;
      downloads: number;
      verifiedDownloads?: number;
      bonus?: number;
      updatedAt: string;
    }>
  >([]);
  const [verified, setVerified] = useState<{ downloads: number; verifiedDownloads: number; bonus: number } | null>(
    null
  );
  const [events, setEvents] = useState<RankingPointEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [claimCode, setClaimCode] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState("");
  const [claimOk, setClaimOk] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [pointsClosed, setPointsClosed] = useState(false);
  const closeIntro = useCallback(() => setIntroDone(true), []);

  /* Canjea un código escrito a mano: suma sus puntos al ranking. */
  const claimPoints = async () => {
    const code = claimCode.trim().toUpperCase();
    if (!code) {
      setClaimOk(false);
      setClaimMsg("Escribe tu código.");
      return;
    }

    if (!acc) {
      setClaimOk(false);
      setClaimMsg("Inicia sesión en Cuenta para canjear códigos.");
      return;
    }

    setClaiming(true);
    setClaimMsg("");

    try {
      const res = await fetch("/api/codes/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        setClaimOk(false);
        setClaimMsg(data?.msg || data?.error || "No se pudo canjear el código.");
        return;
      }

      setClaimOk(true);
      setClaimMsg(data.msg || "¡Código canjeado!");
      setClaimCode("");
      /* Recargamos el ranking para ver los puntos nuevos. */
      const list = await getRanking();
      setRanking(list);
      const me = await getUserRanking(acc.username);
      setVerified(me);
      setEvents(await getPointEvents());
    } catch {
      setClaimOk(false);
      setClaimMsg("No se pudo canjear el código.");
    } finally {
      setClaiming(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setRanking(await getRanking());
      setEvents(await getPointEvents());
      setLoading(false);
    };
    load();
    const handle = () => {
      load();
    };
    window.addEventListener("persons-account-change", handle);
    return () => window.removeEventListener("persons-account-change", handle);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadMine = async () => {
      const me = acc ? await getUserRanking(acc.username) : null;
      if (!cancelled) setVerified(me);
    };
    loadMine();
    return () => {
      cancelled = true;
    };
  }, [acc]);

  /* El historial es público: se refresca solo cada minuto. */
  useEffect(() => {
    const timer = setInterval(() => {
      getPointEvents()
        .then((list) => setEvents(list))
        .catch(() => {});
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  /* Si el usuario llega desde /codigos con el código en la URL
     (?code=PERS-XXXXXXX), se lo ponemos en el campo para que sólo
     tenga que pulsar "Canjear". */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const code = (params.get("code") || "").trim().toUpperCase();
    if (!code) return;

    const timer = setTimeout(() => {
      setClaimCode(code);
      /* Se limpia la URL para no dejar el código en el historial. */
      window.history.replaceState(null, "", window.location.pathname);
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  const myPos = acc ? ranking.findIndex((r) => r.username === acc.username) + 1 : null;

  return (
    <div
      className={styles.page}
      style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 120px" }}
    >
      <div className={styles.ambient} aria-hidden="true">
        <span className={`${styles.orb} ${styles.orbGold}`} />
        <span className={`${styles.orb} ${styles.orbPurple}`} />
        <span className={`${styles.orb} ${styles.orbBlue}`} />
        {AMBIENT_STARS.map((star, i) => (
          <span
            key={i}
            className={styles.star}
            style={
              {
                "--x": `${star.x}%`,
                "--y": `${star.y}%`,
                "--delay": `${star.delay}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      {!introDone && ranking.length > 0 && (
        <RankingIntro entries={ranking.slice(0, 3)} onDone={closeIntro} />
      )}
      <Link
        href="/"
        className={`bounce-click ${styles.backLink}`}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          marginBottom: 18,
          padding: "8px 14px",
          borderRadius: 10,
          border: `1px solid rgba(255,255,255,0.12)`,
          color: "#facc15",
          textDecoration: "none",
          fontWeight: 600,
          fontSize: 14,
        }}
      >
        ← Volver a la tienda
      </Link>

      <h2 className={styles.pageTitle} style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 800 }}>
        🏆 Top de puntos
      </h2>
      <p className={styles.introText} style={{ margin: "0 0 8px", fontSize: 13, color: "#9ca3af" }}>
        Ranking global de quién más puntos tiene (sólo los códigos de alpha).
      </p>
      <p className={styles.introText} style={{ margin: "0 0 18px", fontSize: 12, color: "#6b7280" }}>
        ℹ️ Los códigos del <strong>método normal</strong> dan{" "}
        <strong>2 puntos</strong>. El <strong>método especial</strong> da{" "}
        <strong>3 puntos</strong> y tiene un <strong>40% de probabilidad de dar
        4</strong>. La ruleta va aparte y <strong>no suma puntos</strong>.{" "}
        <strong>Descargar apps no suma nada</strong> al ranking.
      </p>

      <RankingCountdown onClosedChange={setPointsClosed} />

      {/* Generador de códigos: el enlace de alpha apunta a /codigos */}
      <a
        href="/api/codes/go"
        aria-disabled={pointsClosed}
        className={`bounce-click ${styles.actionButton}`}
        style={{
          display: "block",
          opacity: pointsClosed ? 0.45 : 1,
          pointerEvents: pointsClosed ? "none" : "auto",
          marginBottom: 18,
          padding: "16px 18px",
          borderRadius: 16,
          background: "linear-gradient(135deg, #facc15, #f59e0b)",
          color: "#000",
          fontWeight: 800,
          fontSize: 15,
          textDecoration: "none",
          textAlign: "center",
          boxShadow: "0 8px 24px rgba(250,204,21,0.25)",
        }}
      >
        🎁 Generar código
      </a>
      <p
        style={{
          margin: "-8px 0 18px",
          fontSize: 12,
          color: "#6b7280",
          textAlign: "center",
        }}
      >
        Verás los anuncios de alpha (todos los pasos) y al volver te llegará tu
        código normal de 2 puntos.
      </p>

      {/* Método especial: SOLO los 4 links nuevos → 3 pts (40% de 4) */}
      <a
        href="/api/codes/go?method=bonus"
        aria-disabled={pointsClosed}
        className={`bounce-click ${styles.specialButton}`}
        style={{
          display: "block",
          opacity: pointsClosed ? 0.45 : 1,
          pointerEvents: pointsClosed ? "none" : "auto",
          marginBottom: 8,
          padding: "16px 18px",
          borderRadius: 16,
          background: "linear-gradient(135deg, #a855f7, #7c3aed)",
          color: "#fff",
          fontWeight: 800,
          fontSize: 15,
          textDecoration: "none",
          textAlign: "center",
          boxShadow: "0 8px 24px rgba(168,85,247,0.28)",
        }}
      >
        ⭐ Generar código especial (3-4 puntos)
      </a>
      <p
        style={{
          margin: "0 0 18px",
          fontSize: 12,
          color: "#6b7280",
          textAlign: "center",
        }}
      >
        Método especial: sólo los 4 links nuevos. 3 puntos y 40% de
        probabilidad de 4.
      </p>

      {/* Canjear un código a mano: aquí es donde se suman los puntos */}
      <div
        className={styles.claimCard}
        style={{
          marginBottom: 18,
          padding: 16,
          borderRadius: 16,
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <p style={{ margin: "0 0 4px 0", fontSize: 14, fontWeight: 700, color: "#facc15" }}>
          🏆 Canjear código (2, 3 o 4 puntos)
        </p>
        <p style={{ margin: "0 0 10px 0", fontSize: 12, color: "#9ca3af" }}>
          Escribe aquí el código que te dio alpha y te sumamos sus puntos
          (2, 3 o 4 según el método). Límite: {RANKING_POINTS_PER_WINDOW} puntos
          cada 3 horas.
          {claimCode && " (ya está puesto: sólo pulsa Canjear)"}
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            className={styles.claimInput}
            value={claimCode}
            onChange={(e) => setClaimCode(e.target.value.toUpperCase())}
            placeholder="PERS-XXXXXXX"
            disabled={claiming || pointsClosed}
            style={{
              flex: 1,
              minWidth: 180,
              padding: "12px 14px",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(0,0,0,0.25)",
              color: "#fff",
              fontSize: 14,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              letterSpacing: "1px",
            }}
          />
          <button
            onClick={claimPoints}
            disabled={claiming || pointsClosed}
            className={`bounce-click ${styles.claimButton}`}
            style={{
              padding: "12px 20px",
              borderRadius: 12,
              border: "none",
              background: claiming || pointsClosed ? "#64748b" : "#22c55e",
              color: "#fff",
              fontWeight: 800,
              fontSize: 14,
              cursor: pointsClosed ? "not-allowed" : claiming ? "wait" : "pointer",
            }}
          >
            {pointsClosed ? "Ranking cerrado" : claiming ? "Canjeando..." : "Canjear"}
          </button>
        </div>
        {claimMsg && (
          <p
            key={claimMsg}
            className={styles.claimMessage}
            style={{
              margin: "10px 0 0 0",
              fontSize: 12,
              fontWeight: 700,
              color: claimOk ? "#4ade80" : "#fca5a5",
            }}
          >
            {claimMsg}
          </p>
        )}
      </div>

      {/* Ruleta de premios */}
      <Link
        href="/ruleta"
        className={`bounce-click ${styles.rouletteButton}`}
        style={{
          display: "block",
          marginBottom: 18,
          padding: "16px 18px",
          borderRadius: 16,
          background: "linear-gradient(135deg, #a855f7, #6366f1)",
          color: "#ffffff",
          fontWeight: 800,
          fontSize: 15,
          textDecoration: "none",
          textAlign: "center",
          boxShadow: "0 8px 24px rgba(168,85,247,0.25)",
        }}
      >
        🎡 Ruleta de premios (Robux y diamantes)
      </Link>
      <p
        style={{
          margin: "-8px 0 18px",
          fontSize: 12,
          color: "#6b7280",
          textAlign: "center",
        }}
      >
        Cada código de alpha te da 1 giro. Cada 250 giros, regalo garantizado.
      </p>

      {!ready ? null : !acc ? (
        <div
          className={styles.loginCard}
          style={{
            padding: "18px",
            borderRadius: 16,
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.08)",
            textAlign: "center",
          }}
        >
          <p style={{ margin: "0 0 10px", fontSize: 14, color: "#9ca3af" }}>
            Inicia sesión en <strong>Cuenta</strong> para que tus puntos cuenten en el ranking.
          </p>
          <Link
            href="/cuenta"
            className="bounce-click"
            style={{
              display: "inline-block",
              marginTop: 10,
              padding: "10px 18px",
              borderRadius: 10,
              border: "none",
              background: "#facc15",
              color: "#000",
              fontWeight: 700,
              textDecoration: "none",
              fontSize: 15,
            }}
          >
            Ir a Cuenta
          </Link>
        </div>
      ) : (
        <>
          <div
            className={styles.accountCard}
            style={{
              marginBottom: 16,
              padding: 14,
              borderRadius: 14,
              background: "rgba(250,204,21,0.1)",
              border: `1px solid ${myPos === 1 ? "#facc15" : "rgba(250,204,21,0.3)"}`,
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                overflow: "hidden",
                border: `2px solid ${myPos === 1 ? "#facc15" : "rgba(255,255,255,0.12)"}`,
                background: "#0b0c10",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {acc.profilePhoto ? (
                <img src={acc.profilePhoto} alt="perfil" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <span style={{ fontSize: 28 }}>👤</span>
              )}
            </div>
            <div>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 16 }}>{acc.username}</p>
              <p style={{ margin: "2px 0 0", fontSize: 12, color: "#9ca3af" }}>
                {myPos && myPos > 0 ? `#${myPos} del ranking` : "Fuera del top 50"} •{" "}
                {verified
                  ? `${verified.downloads} punto${verified.downloads !== 1 ? "s" : ""}`
                  : "cargando..."}
              </p>
            </div>
          </div>

          <h3
            className={styles.sectionTitle}
            style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 700, color: "#facc15" }}
          >
            📊 Top general
            <span className={styles.liveBadge}>EN VIVO</span>
          </h3>
          {ranking.length === 0 ? (
            <p style={{ color: "#9ca3af", fontSize: 13 }}>Aún no hay puntos registrados.</p>
          ) : (
            <div
              className={styles.rankingList}
              style={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.06)", overflow: "hidden" }}
            >
              {ranking.map((entry, i) => {
                const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`;
                const isMe = acc && entry.username === acc.username;
                return (
                  <Link
                    key={entry.username}
                    href={`/perfil/${encodeURIComponent(entry.username)}`}
                    className={`${styles.rankRow} ${
                      i === 0
                        ? styles.topOne
                        : i === 1
                          ? styles.topTwo
                          : i === 2
                            ? styles.topThree
                            : ""
                    } ${isMe ? styles.isMe : ""}`}
                    style={
                      {
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "10px 14px",
                        borderBottom:
                          i < ranking.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                        textDecoration: "none",
                        color: "inherit",
                        "--i": Math.min(i, 12),
                      } as CSSProperties
                    }
                  >
                    <span
                      className={styles.medal}
                      style={{
                        fontSize: 16,
                        fontWeight: 800,
                        minWidth: 26,
                        color:
                          i === 0 ? "#fbbf24" : i === 1 ? "#94a3b8" : i === 2 ? "#cd7466" : "#9ca3af",
                      }}
                    >
                      {medal}
                    </span>
                    <div
                      className={styles.avatar}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: "50%",
                        overflow: "hidden",
                        border: `2px solid ${isMe ? "#facc15" : "rgba(255,255,255,0.12)"}`,
                        background: "#0b0c10",
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {entry.profilePhoto ? (
                        <img
                          src={entry.profilePhoto}
                          alt="perfil"
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <span style={{ fontSize: 18 }}>👤</span>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p
                        style={{
                          margin: 0,
                          fontWeight: 600,
                          fontSize: 14,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {entry.username}
                      </p>
                      {entry.bonus ? (
                        <p style={{ margin: "1px 0 0", fontSize: 11, color: "#fbbf24" }}>
                          🎁 {entry.bonus} pts por códigos
                        </p>
                      ) : null}                    </div>
                    <span
                      className={styles.points}
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {`${entry.downloads} punto${entry.downloads !== 1 ? "s" : ""}`}
                    </span>
                    <span className={styles.arrow} style={{ color: "#6b7280", fontSize: 16, flexShrink: 0 }} aria-hidden>
                      ›
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Historial público de puntos: hora exacta + origen */}
      <div className={styles.historySection} style={{ marginTop: 28 }}>
        <h3 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 700, color: "#facc15" }}>
          🕒 Historial de puntos
        </h3>
        <p style={{ margin: "0 0 4px", fontSize: 12, color: "#6b7280" }}>
          Público: cada punto reclamado queda registrado con su hora y de dónde vino.
        </p>
        <p style={{ margin: "0 0 12px", fontSize: 12, color: "#9ca3af" }}>
          Toca cualquier perfil para ver sus puntos, giros y códigos completos con hora.
        </p>
        {events.length === 0 ? (
          <p style={{ margin: 0, color: "#9ca3af", fontSize: 13 }}>
            Aún no hay puntos registrados.
          </p>
        ) : (
          <div
            className={styles.historyList}
            style={{
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.06)",
              overflow: "hidden",
            }}
          >
            {events.map((ev, i) => (
              <Link
                key={`${ev.username}-${ev.createdAt}-${i}`}
                href={`/perfil/${encodeURIComponent(ev.username)}`}
                className={styles.eventRow}
                style={
                  {
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 14px",
                    borderBottom:
                      i < events.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                    textDecoration: "none",
                    color: "inherit",
                    "--i": Math.min(i, 12),
                  } as CSSProperties
                }
              >
                <span className={styles.giftIcon} style={{ fontSize: 18 }} aria-hidden>
                  🎁
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 14,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {ev.username}{" "}
                    <span className={styles.newPoints} style={{ color: "#4ade80", fontWeight: 800 }}>+{ev.points} pts</span>
                  </p>
                  <p style={{ margin: "2px 0 0", fontSize: 11, color: "#9ca3af" }}>
                    Código de alpha · {formatPointTime(ev.createdAt)}
                  </p>
                </div>
                <span style={{ fontSize: 11, color: "#6b7280", whiteSpace: "nowrap" }}>
                  {timeAgo(ev.createdAt)}
                </span>
                <span className={styles.arrow} style={{ color: "#6b7280", fontSize: 16, flexShrink: 0 }} aria-hidden>
                  ›
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
