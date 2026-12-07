"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import styles from "./RankingLeaderSpotlight.module.css";

type Entry = {
  username: string;
  profilePhoto?: string;
  downloads: number;
};

const SPARKLES = Array.from({ length: 9 }, (_, i) => ({
  x: `${(i * 31 + 8) % 100}%`,
  y: `${(i * 47 + 12) % 80}%`,
  delay: `${(i % 6) * 0.4}s`,
}));

export default function RankingLeaderSpotlight({
  entries,
  loading = false,
}: {
  entries: Entry[];
  loading?: boolean;
}) {
  const leader = entries[0];
  const points = Math.max(0, Number(leader?.downloads ?? 0));
  const secondPoints = Math.max(0, Number(entries[1]?.downloads ?? 0));
  const [displayPoints, setDisplayPoints] = useState(0);

  useEffect(() => {
    if (!leader || points <= 0) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let frame = 0;
    let startedAt = 0;
    const duration = 950;

    const tick = (time: number) => {
      if (!startedAt) startedAt = time;
      const progress = Math.min(1, (time - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayPoints(Math.round(points * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame((time) => {
      if (reduceMotion) {
        setDisplayPoints(points);
        return;
      }
      tick(time);
    });

    return () => cancelAnimationFrame(frame);
  }, [leader, points]);

  const advantage = Math.max(0, points - secondPoints);
  const barWidth = useMemo(() => {
    if (points <= 0) return 0;
    if (secondPoints <= 0) return 100;
    return Math.max(12, Math.min(100, Math.round((advantage / points) * 100)));
  }, [advantage, points, secondPoints]);

  if (loading) {
    return <div className={styles.skeleton} aria-label="Cargando líder del ranking" />;
  }

  if (!leader || points <= 0) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon} aria-hidden="true">
          👑
        </span>
        <p className={styles.emptyTitle}>El trono está libre</p>
        <p className={styles.emptyText}>
          Todavía nadie tiene puntos. Genera un código y sé el primero en
          aparecer aquí.
        </p>
      </div>
    );
  }

  return (
    <section className={styles.card} aria-label="Líder del ranking">
      <span className={styles.crown} aria-hidden="true">
        👑
      </span>
      <div className={styles.sparkles} aria-hidden="true">
        {SPARKLES.map((sparkle, i) => (
          <span
            key={i}
            className={styles.sparkle}
            style={
              {
                "--x": sparkle.x,
                "--y": sparkle.y,
                "--delay": sparkle.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <Link
        href={`/perfil/${encodeURIComponent(leader.username)}`}
        className={styles.main}
      >
        <div className={styles.avatarWrap}>
          <span className={styles.ring} aria-hidden="true" />
          <div className={styles.avatar}>
            {leader.profilePhoto ? (
              <img src={leader.profilePhoto} alt={`Foto de ${leader.username}`} />
            ) : (
              <span aria-hidden="true">👤</span>
            )}
          </div>
          <span className={styles.badge}>#1</span>
        </div>

        <div className={styles.info}>
          <p className={styles.kicker}>EL MÁS DESCARGADO</p>
          <p className={styles.name}>{leader.username}</p>
          <p className={styles.points}>
            <strong>{displayPoints}</strong> puntos
          </p>
          <div className={styles.bar} aria-hidden="true">
            <span style={{ width: `${barWidth}%` }} />
          </div>
          <p className={styles.sub}>
            {secondPoints > 0
              ? `${advantage} punto${advantage === 1 ? "" : "s"} de ventaja sobre el #2`
              : "Lidera el ranking en este momento"}
          </p>
        </div>

        <span className={styles.arrow} aria-hidden="true">
          ›
        </span>
      </Link>
    </section>
  );
}
