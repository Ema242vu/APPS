"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { useAccount } from "@/lib/use-account";
import {
  MISSION_DAYS,
  MISSION_REWARDS,
  MISSIONS_PER_DAY,
  MISSION_SLOTS,
  formatMissionCountdown,
  DAILY_STREAK_MILESTONES,
  DAILY_STREAK_MILESTONE_REWARDS,
  type MissionReward,
  type MissionStateWithStreak,
  type DailyStreakState,
} from "@/lib/missions";
import styles from "./misiones.module.css";

type Feedback = { ok: boolean; text: string } | null;

const AMBIENT_STARS = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 43 + 7) % 100,
  y: (i * 61 + 11) % 100,
  delay: `${(i % 8) * 0.45}s`,
}));

const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  x: `${(i * 37 + 5) % 100}%`,
  color: ["#facc15", "#a855f7", "#4ade80", "#fb923c", "#38bdf8"][i % 5],
  delay: `${(i % 7) * 0.07}s`,
  dur: `${1.5 + (i % 5) * 0.2}s`,
  drift: `${(i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 14)}px`,
}));

function rewardIcon(reward: MissionReward | null): string {
  return reward ? MISSION_REWARDS[reward].icon : "🎁";
}

function rewardLabel(reward: MissionReward | null): string {
  return reward ? MISSION_REWARDS[reward].label : "Recompensa";
}

export default function MissionsClient() {
  const { account: acc, ready } = useAccount();
  const [missionState, setMissionState] = useState<MissionStateWithStreak | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReward, setSelectedReward] = useState<MissionReward | null>(null);
  const [starting, setStarting] = useState(false);
  const [code, setCode] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const reloadedUnlockRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadState = useCallback(async () => {
    if (!acc) {
      setMissionState(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/missions/state", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        setError(data?.error || "No se pudieron cargar tus misiones.");
        setMissionState(null);
        return;
      }

      setMissionState(data.state as MissionStateWithStreak);
    } catch {
      setError("No se pudieron cargar tus misiones.");
      setMissionState(null);
    } finally {
      setLoading(false);
    }
  }, [acc]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      void loadState();
    }, 0);
    return () => clearTimeout(timer);
  }, [ready, loadState]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const initial = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);

  /* Si el día se desbloquea mientras la página está abierta, se
     vuelve a pedir el estado una sola vez. */
  useEffect(() => {
    if (now === null || !missionState?.nextDayAt) return;
    if (now < missionState.nextDayAt) return;
    if (reloadedUnlockRef.current === missionState.nextDayAt) return;

    reloadedUnlockRef.current = missionState.nextDayAt;
    void loadState();
  }, [now, missionState?.nextDayAt, loadState]);

  /* Código que llega desde /codigos: /misiones?code=PERS-XXXXXXX */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const incoming = (params.get("code") || "").trim().toUpperCase();
    if (!incoming) return;

    const timer = setTimeout(() => {
      setCode(incoming);
      window.history.replaceState(null, "", window.location.pathname);
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current) clearTimeout(celebrateTimerRef.current);
    };
  }, []);

  const triggerCelebration = useCallback(() => {
    setCelebrate(true);
    if (celebrateTimerRef.current) clearTimeout(celebrateTimerRef.current);
    celebrateTimerRef.current = setTimeout(() => setCelebrate(false), 2800);
  }, []);

  const startChallenge = async () => {
    if (!selectedReward) {
      setFeedback({ ok: false, text: "Elige 80 Robux o 100 diamantes para empezar." });
      return;
    }

    setStarting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/missions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ reward: selectedReward }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        setFeedback({
          ok: false,
          text: data?.msg || "No se pudo empezar la racha.",
        });
        if (data?.state) setMissionState(data.state as MissionStateWithStreak);
        return;
      }

      setMissionState(data.state as MissionStateWithStreak);
      setSelectedReward(null);
      setFeedback({ ok: true, text: data.msg || "¡Racha iniciada!" });
      triggerCelebration();
    } catch {
      setFeedback({ ok: false, text: "No se pudo empezar la racha." });
    } finally {
      setStarting(false);
    }
  };

  const claimMission = async () => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setFeedback({ ok: false, text: "Escribe el código que te dio la página de códigos." });
      return;
    }

    setClaiming(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/missions/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code: clean }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        setFeedback({
          ok: false,
          text: data?.msg || "No se pudo completar la misión.",
        });
        if (data?.state) setMissionState(data.state as MissionStateWithStreak);
        return;
      }

      setMissionState(data.state as MissionStateWithStreak);
      setCode("");
      setFeedback({ ok: true, text: data.msg || "¡Misión completada!" });

      if (data.dayCompleted || data.challengeCompleted) {
        triggerCelebration();
      }
    } catch {
      setFeedback({ ok: false, text: "No se pudo completar la misión." });
    } finally {
      setClaiming(false);
    }
  };

  const started = Boolean(missionState?.started);
  const completed = Boolean(missionState?.completed);
  const currentDay = missionState?.currentDay ?? 1;
  const completedDays = missionState?.completedDays ?? 0;
  const missionsDone = missionState?.missionsDone ?? 0;
  const reward = missionState?.reward ?? null;
  const rewardInfo = reward ? MISSION_REWARDS[reward] : null;

  const remainingMs = useMemo(() => {
    if (!missionState?.nextDayAt || now === null) return 0;
    return Math.max(0, missionState.nextDayAt - now);
  }, [missionState?.nextDayAt, now]);

  const locked = Boolean(
    missionState?.locked && (now === null || remainingMs > 0)
  );
  const progressPercent = Math.min(
    100,
    Math.round((missionsDone / MISSIONS_PER_DAY) * 100)
  );

  const missionRows = useMemo(() => {
    return MISSION_SLOTS.map((info, index) => {
      const row = missionState?.missions.find((mission) => mission.slot === info.slot);
      return {
        ...info,
        index,
        done: Boolean(row?.done),
        points: Number(row?.points ?? 0),
      };
    });
  }, [missionState?.missions]);

  return (
    <div className={styles.page}>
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
                "--delay": star.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {celebrate && (
        <div className={styles.confetti} aria-hidden="true">
          {CONFETTI.map((piece, i) => (
            <span
              key={i}
              className={styles.confettiPiece}
              style={
                {
                  "--x": piece.x,
                  "--color": piece.color,
                  "--delay": piece.delay,
                  "--dur": piece.dur,
                  "--drift": piece.drift,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      <main className={styles.shell}>
        <div className={styles.topBar}>
          <Link href="/ranking" className={`bounce-click ${styles.backLink}`}>
            ← Volver al ranking
          </Link>
          <span className={styles.chip}>🔥 5 misiones · 7 días</span>
        </div>

        <header className={styles.hero}>
          <p className={styles.eyebrow}>RACHA DIARIA</p>
          <h1 className={styles.title}>
            Misiones <span>de 7 días</span>
          </h1>
          <p className={styles.subtitle}>
            Completa 5 misiones cada día con tus códigos de alpha. Al terminar
            los 7 días, reclamas la recompensa que elijas.
          </p>
          {started && rewardInfo ? (
            <span className={styles.rewardBadge}>
              {rewardInfo.icon} Recompensa elegida: <strong>{rewardInfo.label}</strong>
            </span>
          ) : (
            <span className={styles.rewardBadge}>
              🎁 Elige entre 80 Robux o 100 diamantes
            </span>
          )}
        </header>

        {!ready ? (
          <>
            <div className={styles.skeleton} />
            <div className={styles.skeleton} />
          </>
        ) : !acc ? (
          <div className={styles.loginCard}>
            <span className={styles.loginIcon} aria-hidden="true">
              🔐
            </span>
            <h2 className={styles.loginTitle}>Inicia sesión para empezar</h2>
            <p className={styles.loginText}>
              Las misiones, la racha y la recompensa quedan guardadas en tu
              cuenta protegida. Nadie puede avanzar por ti.
            </p>
            <Link href="/cuenta" className={`bounce-click ${styles.loginButton}`}>
              Ir a mi cuenta
            </Link>
          </div>
        ) : error ? (
          <div className={styles.errorCard}>
            <p style={{ margin: 0 }}>{error}</p>
            <button
              type="button"
              onClick={loadState}
              className={`bounce-click ${styles.claimButton}`}
              style={{ marginTop: 12 }}
            >
              Reintentar
            </button>
          </div>
        ) : loading && !missionState ? (
          <>
            <div className={styles.skeleton} />
            <div className={styles.skeleton} />
            <div className={styles.skeleton} />
          </>
        ) : !started ? (
          <section className={styles.card + " " + styles.startCard}>
            <h2 className={styles.cardTitle}>Elige tu recompensa final</h2>
            <p className={styles.cardText}>
              Antes de comenzar la racha, decide qué quieres recibir si
              completas los 7 días. La elección no se puede cambiar después.
            </p>

            <div className={styles.rewardGrid}>
              {(["robux80", "diamantes100"] as MissionReward[]).map((id) => {
                const info = MISSION_REWARDS[id];
                const selected = selectedReward === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedReward(id)}
                    className={`${styles.rewardCard} ${
                      selected ? styles.rewardCardSelected : ""
                    }`}
                    aria-pressed={selected}
                  >
                    <span className={styles.rewardIcon} aria-hidden="true">
                      {info.icon}
                    </span>
                    <p className={styles.rewardName}>{info.label}</p>
                    <p className={styles.rewardDesc}>{info.description}</p>
                    {selected && (
                      <span className={styles.rewardCheck} aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={startChallenge}
              disabled={!selectedReward || starting}
              className={`bounce-click ${styles.startButton}`}
            >
              {starting
                ? "Iniciando racha…"
                : selectedReward
                  ? `Empezar racha por ${rewardLabel(selectedReward)}`
                  : "Elige una recompensa para empezar"}
            </button>

            {feedback && (
              <p
                className={`${styles.message} ${
                  feedback.ok ? styles.messageOk : styles.messageErr
                }`}
              >
                {feedback.text}
              </p>
            )}

            <div className={styles.rules}>
              <p className={styles.rulesTitle}>Cómo funciona</p>
              <ul className={styles.rulesList}>
                <li>5 misiones por día durante 7 días seguidos de desafío.</li>
                <li>
                  Cada misión se completa canjeando un código de la página de
                  códigos.
                </li>
                <li>
                  Los códigos normales dan 2 puntos y los especiales 3 o 4.
                  Esos puntos sirven para la misión, <strong>no suman al ranking</strong>.
                </li>
                <li>
                  El siguiente día se abre a medianoche (UTC-5). Si un día se te
                  pasa, puedes continuar donde lo dejaste.
                </li>
                <li>
                  La recompensa queda registrada al completar el día 7 y se
                  entrega por Telegram.
                </li>
              </ul>
            </div>
          </section>
        ) : (
          <>
            <section className={styles.card + " " + styles.streakCard}>
              <div className={styles.streakHeader}>
                <div>
                  <h2 className={styles.streakTitle}>🔥 Tu racha diaria</h2>
                  <p className={styles.streakSub}>
                    {completed
                      ? "¡Completaste los 7 días! Tu recompensa está registrada."
                      : locked
                        ? `Día ${currentDay} de 7 · el siguiente día se abre a medianoche.`
                        : `Día ${currentDay} de 7 · completa las 5 misiones de hoy.`}
                  </p>
                </div>
                <span className={styles.streakCount}>
                  <strong>{completedDays}</strong> / {MISSION_DAYS} días
                </span>
              </div>

              <div className={styles.flameRow}>
                {Array.from({ length: MISSION_DAYS }, (_, index) => {
                  const day = index + 1;
                  const done = day <= completedDays;
                  const current = !completed && day === currentDay;
                  return (
                    <div
                      key={day}
                      className={`${styles.flame} ${done ? styles.flameDone : ""} ${
                        current ? styles.flameCurrent : ""
                      } ${!done && !current ? styles.flameFuture : ""}`}
                      title={done ? `Día ${day} completado` : `Día ${day}`}
                    >
                      <span className={styles.flameIcon} aria-hidden="true">
                        {done ? "🔥" : "🕯️"}
                      </span>
                      <span className={styles.flameDay}>Día {day}</span>
                    </div>
                  );
                })}
              </div>

              <div className={styles.progressTrack} aria-hidden="true">
                <span
                  className={styles.progressFill}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className={styles.progressText}>
                <span>
                  Día {currentDay}: <strong>{missionsDone}/5</strong> misiones
                </span>
                <span>
                  {completed ? "Racha completada" : `${completedDays}/7 días`}
                </span>
              </div>
            </section>

            {/* Racha diaria consecutiva (estilo Duolingo) */}
            <section className={styles.card + " " + styles.dailyStreakCard}>
              <div className={styles.dailyStreakHeader}>
                <div>
                  <h2 className={styles.dailyStreakTitle}>🔥 Racha diaria</h2>
                  <p className={styles.dailyStreakSub}>
                    Completa al menos 1 misión cada día para mantener la llama encendida.
                  </p>
                </div>
                <span className={styles.dailyStreakCount}>
                  <strong>{missionState?.dailyStreak?.currentStreak ?? 0}</strong> días
                </span>
              </div>

              <div className={styles.dailyStreakFlames}>
                {Array.from({ length: 7 }, (_, index) => {
                  const day = index + 1;
                  const streak = missionState?.dailyStreak?.currentStreak ?? 0;
                  const lit = day <= streak;
                  return (
                    <div
                      key={day}
                      className={`${styles.dailyFlame} ${lit ? styles.dailyFlameLit : ""}`}
                      title={lit ? `Día ${day} consecutivo` : `Día ${day}`}
                    >
                      <span className={styles.dailyFlameIcon} aria-hidden="true">
                        {lit ? "🔥" : "🕯️"}
                      </span>
                      <span className={styles.dailyFlameDay}>Día {day}</span>
                    </div>
                  );
                })}
              </div>

              <div className={styles.dailyStreakProgress}>
                <div className={styles.dailyStreakProgressTrack} aria-hidden="true">
                  <span
                    className={styles.dailyStreakProgressFill}
                    style={{
                      width: `${Math.min(
                        100,
                        ((missionState?.dailyStreak?.currentStreak ?? 0) / 7) * 100
                      )}%`,
                    }}
                  />
                </div>
                <p className={styles.dailyStreakProgressText}>
                  {missionState?.dailyStreak?.nextMilestone ? (
                    <>
                      Próximo hito: <strong>{missionState.dailyStreak.nextMilestone.label}</strong> ({missionState.dailyStreak.nextMilestone.days} días) — faltan{" "}
                      <strong>
                        {missionState.dailyStreak.nextMilestone.days -
                          (missionState.dailyStreak.currentStreak ?? 0)}
                      </strong>{" "}
                      días
                    </>
                  ) : (
                    "🏆 ¡Racha máxima alcanzada!"
                  )}
                </p>
              </div>

              <div className={styles.dailyStreakMilestones}>
                <p className={styles.dailyStreakMilestonesTitle}>Hitos</p>
                <div className={styles.dailyStreakMilestonesList}>
                  {DAILY_STREAK_MILESTONE_REWARDS.map((milestone) => {
                    const achieved =
                      (missionState?.dailyStreak?.achievedMilestones ?? []).includes(
                        milestone.days
                      );
                    const current =
                      (missionState?.dailyStreak?.currentStreak ?? 0) >=
                      milestone.days;
                    return (
                      <div
                        key={milestone.days}
                        className={`${styles.dailyMilestone} ${
                          achieved ? styles.dailyMilestoneAchieved : ""
                        } ${current ? styles.dailyMilestoneCurrent : ""}`}
                        title={
                          achieved
                            ? `¡Completado! ${milestone.description}`
                            : `Faltan ${milestone.days - (missionState?.dailyStreak?.currentStreak ?? 0)} días`
                        }
                      >
                        <span className={styles.dailyMilestoneIcon} aria-hidden="true">
                          {milestone.icon}
                        </span>
                        <span className={styles.dailyMilestoneLabel}>
                          {milestone.label}
                        </span>
                        <span className={styles.dailyMilestoneDays}>
                          {milestone.days} días
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className={styles.dailyStreakBest}>
                🏅 Tu mejor racha: <strong>{missionState?.dailyStreak?.longestStreak ?? 0}</strong> días consecutivos
              </p>
            </section>

            {feedback && (
              <p
                className={`${styles.message} ${
                  feedback.ok ? styles.messageOk : styles.messageErr
                }`}
              >
                {feedback.text}
              </p>
            )}

            {completed ? (
              <section className={styles.completeCard}>
                <span className={styles.completeIcon} aria-hidden="true">
                  🏆
                </span>
                <h2 className={styles.completeTitle}>¡Racha de 7 días completada!</h2>
                <p className={styles.completeText}>
                  Elegiste <strong>{rewardLabel(reward)}</strong>. Tu recompensa
                  quedó registrada y el equipo la revisará para entregártela por
                  Telegram.
                </p>
                <span
                  className={`${styles.rewardPill} ${
                    missionState?.rewardStatus === "delivered"
                      ? styles.rewardPillDelivered
                      : ""
                  }`}
                >
                  {rewardIcon(reward)} {rewardLabel(reward)} ·{" "}
                  {missionState?.rewardStatus === "delivered"
                    ? "Entregada"
                    : "En revisión"}
                </span>
                <br />
                <a
                  href="https://t.me/personsoficial"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.telegramLink}
                >
                  Abrir Telegram para coordinar la entrega
                </a>
              </section>
            ) : (
              <section className={styles.card}>
                <div className={styles.missionsHeader}>
                  <div>
                    <h2 className={styles.cardTitle}>
                      Misiones del Día {currentDay}
                    </h2>
                    <p className={styles.missionsSub}>
                      {locked
                        ? "Estas misiones se abren cuando empiece el nuevo día."
                        : "Canjea un código para completar la siguiente misión."}
                    </p>
                  </div>
                  <span className={styles.streakCount}>
                    <strong>{missionsDone}</strong> / {MISSIONS_PER_DAY}
                  </span>
                </div>

                {missionRows.map((mission) => (
                  <div
                    key={mission.slot}
                    className={`${styles.missionRow} ${
                      mission.done ? styles.missionDone : ""
                    } ${locked && !mission.done ? styles.missionLocked : ""}`}
                    style={{ "--i": mission.index } as CSSProperties}
                  >
                    <span className={styles.missionIcon} aria-hidden="true">
                      {mission.icon}
                    </span>
                    <div className={styles.missionInfo}>
                      <p className={styles.missionTitle}>{mission.title}</p>
                      <p className={styles.missionSub}>
                        {mission.done
                          ? `Completada · +${mission.points} pts`
                          : locked
                            ? "Se abre a medianoche"
                            : "Canjea un código para completarla"}
                      </p>
                    </div>
                    {mission.done ? (
                      <span className={styles.check} aria-label="Completada">
                        ✓
                      </span>
                    ) : (
                      <span className={styles.missionPoints}>+2 a 4 pts</span>
                    )}
                  </div>
                ))}

                {locked ? (
                  <div className={styles.lockCard}>
                    <span className={styles.lockIcon} aria-hidden="true">
                      🌙
                    </span>
                    <p className={styles.lockTitle}>
                      Día {currentDay} bloqueado
                    </p>
                    <p className={styles.lockText}>
                      Ya completaste el día anterior. Vuelve cuando termine la
                      cuenta atrás para seguir con la racha.
                    </p>
                    <p className={styles.lockTimer}>
                      {formatMissionCountdown(remainingMs)}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className={styles.claimForm}>
                      <input
                        value={code}
                        onChange={(event) =>
                          setCode(event.target.value.toUpperCase())
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") void claimMission();
                        }}
                        placeholder="PERS-XXXXXXX"
                        className={styles.codeInput}
                        disabled={claiming}
                        autoComplete="off"
                        spellCheck={false}
                      />
                      <button
                        type="button"
                        onClick={claimMission}
                        disabled={claiming}
                        className={`bounce-click ${styles.claimButton}`}
                      >
                        {claiming ? "Completando…" : "Completar misión"}
                      </button>
                    </div>

                    <div className={styles.linksRow}>
                      <a
                        href="/api/codes/go?from=misiones"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`bounce-click ${styles.linkButton} ${styles.linkNormal}`}
                      >
                        🎁 Misión 1
                      </a>
                      <a
                        href="/api/codes/go?from=misiones"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`bounce-click ${styles.linkButton} ${styles.linkNormal}`}
                      >
                        🎁 Misión 2
                      </a>
                      <a
                        href="/api/codes/go?from=misiones"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`bounce-click ${styles.linkButton} ${styles.linkNormal}`}
                      >
                        🎁 Misión 3
                      </a>
                      <a
                        href="/api/codes/go?from=misiones"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`bounce-click ${styles.linkButton} ${styles.linkNormal}`}
                      >
                        🎁 Misión 4
                      </a>
                      <a
                        href="/api/codes/go?from=misiones"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`bounce-click ${styles.linkButton} ${styles.linkNormal}`}
                      >
                        🎁 Misión 5
                      </a>
                    </div>

                    <p className={styles.hint}>
                      Cada misión usa su link específico (arriba). Completa las 5
                      misiones del día para avanzar la racha. Si fallas un día,
                      pierdes la racha diaria.
                    </p>
                  </>
                )}
              </section>
            )}

            <div className={styles.rules}>
              <p className={styles.rulesTitle}>Reglas de la racha</p>
              <ul className={styles.rulesList}>
                <li>5 misiones por día · 35 misiones en total.</li>
                <li>El siguiente día se abre a medianoche (UTC-5).</li>
                <li>
                  Los puntos del código valen para la misión; <strong>no suman
                  al ranking</strong>. Un código usado en misión no puede usarse
                  en el ranking y viceversa.
                </li>
                <li>
                  La recompensa elegida se registra al completar el día 7 y se
                  entrega por Telegram.
                </li>
              </ul>
            </div>
          </>
        )}

        <footer className={styles.footer}>
          <div className={styles.footerLinks}>
            <Link href="/ranking" className={styles.footerLink}>
              🏆 Ranking
            </Link>
            <Link href="/codigos" className={styles.footerLink}>
              🎟️ Página de códigos
            </Link>
            <Link href="/cuenta" className={styles.footerLink}>
              👤 Mi cuenta
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
