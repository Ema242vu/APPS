"use client";

import { useEffect, useState } from "react";
import {
  isRankingPointsClosed,
  RANKING_POINTS_CLOSE_AT,
  RANKING_POINTS_COUNTDOWN_MS,
} from "@/lib/points-limit";
import styles from "./ranking.module.css";

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

function TimeBlock({ value, label }: { value: string; label: string }) {
  return (
    <div className={styles.timeBlock}>
      <span key={value} className={styles.timeValue}>
        {value}
      </span>
      <span className={styles.timeLabel}>{label}</span>
    </div>
  );
}

export default function RankingCountdown({
  onClosedChange,
}: {
  onClosedChange: (closed: boolean) => void;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => {
      const current = Date.now();
      setNow(current);
      onClosedChange(isRankingPointsClosed(current));
    };
    const initial = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [onClosedChange]);

  const closed = now !== null && isRankingPointsClosed(now);
  const remaining =
    now === null ? RANKING_POINTS_COUNTDOWN_MS : Math.max(0, RANKING_POINTS_CLOSE_AT - now);
  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const progress = Math.max(0, Math.min(100, (remaining / RANKING_POINTS_COUNTDOWN_MS) * 100));

  return (
    <section
      className={`${styles.countdown} ${closed ? styles.countdownClosed : ""}`}
      aria-label="Cierre de la recepción de puntos"
      aria-live={closed ? "polite" : "off"}
    >
      <div className={styles.countdownHeader}>
        <span className={styles.hourglass} aria-hidden="true">
          {closed ? "🔒" : "⏳"}
        </span>
        <div>
          <p className={styles.countdownTitle}>
            {closed ? "Recepción de puntos cerrada" : "El ranking deja de recibir puntos en"}
          </p>
          <p className={styles.countdownSubtitle}>
            {closed
              ? "El ranking está pausado. Pronto se anunciará el reinicio de puntos."
              : "Canjea tus códigos antes de que el tiempo llegue a cero."}
          </p>
        </div>
      </div>

      {!closed && (
        <div
          className={styles.countdownDigits}
          role="timer"
          aria-label={`${hours} horas, ${minutes} minutos y ${seconds} segundos restantes`}
        >
          <TimeBlock value={twoDigits(hours)} label="HORAS" />
          <span className={styles.timeSeparator}>:</span>
          <TimeBlock value={twoDigits(minutes)} label="MIN" />
          <span className={styles.timeSeparator}>:</span>
          <TimeBlock value={twoDigits(seconds)} label="SEG" />
        </div>
      )}

      <div className={styles.countdownTrack} aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>
    </section>
  );
}
