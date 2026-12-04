"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { RankingEntry } from "@/lib/ranking";
import styles from "./RankingIntro.module.css";

const CONFETTI_COLORS = ["#facc15", "#f97316", "#a855f7", "#38bdf8", "#4ade80", "#ffffff"];

const CONFETTI = Array.from({ length: 44 }, (_, i) => ({
  left: (i * 37 + 7) % 100,
  delay: (i % 12) * 0.09,
  duration: 2.3 + (i % 5) * 0.24,
  drift: ((i % 7) - 3) * 24,
  rotate: 420 + (i % 6) * 180,
  size: 5 + (i % 4) * 2,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
}));

const SPARKS = Array.from({ length: 12 }, (_, i) => ({
  angle: i * 30,
  delay: 0.85 + (i % 4) * 0.12,
}));

function AnimatedNumber({ value, delay }: { value: number; delay: number }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const timeout = window.setTimeout(() => setShown(value), 0);
      return () => window.clearTimeout(timeout);
    }

    let frame = 0;
    let start = 0;
    const timeout = window.setTimeout(() => {
      const tick = (time: number) => {
        if (!start) start = time;
        const progress = Math.min(1, (time - start) / 1050);
        const eased = 1 - Math.pow(1 - progress, 3);
        setShown(Math.round(value * eased));
        if (progress < 1) frame = window.requestAnimationFrame(tick);
      };
      frame = window.requestAnimationFrame(tick);
    }, delay);
    /* Algunos móviles pausan requestAnimationFrame para ahorrar
       batería: el número final no debe depender de ello. */
    const finishTimeout = window.setTimeout(() => setShown(value), delay + 1350);

    return () => {
      window.clearTimeout(timeout);
      window.clearTimeout(finishTimeout);
      window.cancelAnimationFrame(frame);
    };
  }, [value, delay]);

  return <>{shown}</>;
}

function Crown() {
  return (
    <svg className={styles.crown} viewBox="0 0 72 52" aria-hidden="true">
      <defs>
        <linearGradient id="ranking-crown-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff7ae" />
          <stop offset="0.42" stopColor="#facc15" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path
        d="M7 14 21 27 36 6 51 27 65 14 59 43H15L7 14Z"
        fill="url(#ranking-crown-gold)"
        stroke="#fff3a3"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M16 36h42" stroke="#b45309" strokeWidth="3" strokeLinecap="round" opacity=".55" />
      <circle cx="7" cy="12" r="4" fill="#fff7ae" />
      <circle cx="36" cy="6" r="4" fill="#fff7ae" />
      <circle cx="65" cy="12" r="4" fill="#fff7ae" />
    </svg>
  );
}

export default function RankingIntro({
  entries,
  onDone,
}: {
  entries: RankingEntry[];
  onDone: () => void;
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeout = window.setTimeout(onDone, reduced ? 1800 : 4600);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDone();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onDone]);

  const slots = [
    { entry: entries[1], place: 2, className: styles.second },
    { entry: entries[0], place: 1, className: styles.first },
    { entry: entries[2], place: 3, className: styles.third },
  ];

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Presentación del top 3 del ranking"
      onClick={onDone}
    >
      <div className={styles.aurora} aria-hidden="true" />
      <div className={styles.spotlight} aria-hidden="true" />

      <div className={styles.confetti} aria-hidden="true">
        {CONFETTI.map((piece, i) => (
          <span
            key={i}
            style={
              {
                "--left": `${piece.left}%`,
                "--delay": `${piece.delay}s`,
                "--duration": `${piece.duration}s`,
                "--drift": `${piece.drift}px`,
                "--rotate": `${piece.rotate}deg`,
                "--size": `${piece.size}px`,
                "--color": piece.color,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <button className={styles.skip} onClick={onDone} aria-label="Saltar animación">
        Saltar ✕
      </button>

      <div className={styles.content}>
        <p className={styles.eyebrow}>🏆 SALÓN DE LA FAMA 🏆</p>
        <h2 className={styles.title}>LOS REYES DEL RANKING</h2>
        <p className={styles.subtitle}>El podio más legendario de la comunidad</p>

        <div className={styles.podium}>
          {slots.map(({ entry, place, className }) => (
            <div key={place} className={`${styles.slot} ${className}`}>
              {entry ? (
                <div className={styles.person}>
                  {place === 1 && (
                    <div className={styles.winnerAura} aria-hidden="true">
                      <Crown />
                      <div className={styles.rays} />
                      {SPARKS.map((spark, i) => (
                        <span
                          key={i}
                          className={styles.spark}
                          style={
                            {
                              "--angle": `${spark.angle}deg`,
                              "--delay": `${spark.delay}s`,
                            } as CSSProperties
                          }
                        >
                          ✦
                        </span>
                      ))}
                    </div>
                  )}

                  <div className={styles.avatarRing}>
                    <div className={styles.avatar}>
                      {entry.profilePhoto ? (
                        // Las fotos son data URLs locales de la cuenta; no pasan por next/image.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={entry.profilePhoto} alt={`Foto de ${entry.username}`} draggable={false} />
                      ) : (
                        <span aria-hidden="true">👤</span>
                      )}
                    </div>
                    <span className={styles.medal} aria-label={`Puesto ${place}`}>
                      {place === 1 ? "🥇" : place === 2 ? "🥈" : "🥉"}
                    </span>
                  </div>

                  <p className={styles.username} title={entry.username}>
                    {entry.username}
                  </p>
                  <p className={styles.points}>
                    <strong>
                      <AnimatedNumber value={entry.downloads} delay={550 + place * 130} />
                    </strong>
                    <span>puntos</span>
                  </p>
                </div>
              ) : (
                <div className={styles.emptyPerson} aria-hidden="true">?</div>
              )}
              <div className={styles.base}>
                <span>{place}</span>
              </div>
            </div>
          ))}
        </div>

        <p className={styles.continue}>Toca para entrar al ranking</p>
      </div>
    </div>
  );
}
