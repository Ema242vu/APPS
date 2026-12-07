"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  clearAccountSession,
  isSkipActive,
  remainingSkipMinutes,
  grantSkip,
} from "@/lib/accounts";
import { useAccount } from "@/lib/use-account";
import { getPublicProfile, type PublicProfile } from "@/lib/ranking";
import AuthForm from "@/components/AuthForm";
import ProfileEditor from "@/components/ProfileEditor";
import CodeRedeem from "@/components/CodeRedeem";
import SkipBanner from "@/components/SkipBanner";
import {
  MISSION_DAYS,
  missionRewardIcon,
  missionRewardLabel,
} from "@/lib/missions";
import AccountSecurity from "./AccountSecurity";
import styles from "./cuenta.module.css";

type Tab = "perfil" | "codigos" | "misiones";

export default function CuentaPage() {
  const [tab, setTab] = useState<Tab>("perfil");
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const { account: acc, ready, refresh } = useAccount();
  const username = acc?.username;

  const active = isSkipActive(acc);
  const mins = active ? remainingSkipMinutes(acc!) : 0;

  useEffect(() => {
    if (!username) return;
    let cancelled = false;

    getPublicProfile(username).then((result) => {
      if (!cancelled) setProfile(result.profile);
    });

    return () => {
      cancelled = true;
    };
  }, [username]);

  const handleShortlinks = () => {
    if (!acc) return;
    grantSkip(acc, 30);
    refresh();
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      }).catch(() => null);
    } finally {
      clearAccountSession();
      setProfile(null);
      setTab("perfil");
      setLoggingOut(false);
    }
  };

  if (!ready) {
    return (
      <div className={styles.page}>
        <div className={styles.ambient} aria-hidden="true">
          <span className={`${styles.orb} ${styles.orbGold}`} />
          <span className={`${styles.orb} ${styles.orbPurple}`} />
        </div>
        <div className={styles.loader} role="status">
          <span className={styles.loaderRing} aria-hidden="true" />
          <span>Comprobando tu sesión segura…</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.ambient} aria-hidden="true">
        <span className={`${styles.orb} ${styles.orbGold}`} />
        <span className={`${styles.orb} ${styles.orbPurple}`} />
        <span className={`${styles.orb} ${styles.orbBlue}`} />
      </div>

      <main className={styles.shell}>
        <div className={styles.topBar}>
          <Link href="/" className={`bounce-click ${styles.backLink}`}>
            ← Volver a la tienda
          </Link>
          <span className={styles.privateChip}>
            {acc ? "🛡️ SESIÓN PROTEGIDA" : "🔐 ÁREA PRIVADA"}
          </span>
        </div>

        {!acc ? (
          <div className={styles.authCard}>
            <div className={styles.authIntro}>
              <span className={styles.authEyebrow}>CUENTA SEGURA</span>
              <h1 className={styles.authTitle}>
                Tu cuenta, <span>bajo llave</span>
              </h1>
              <p className={styles.authText}>
                Ahora tu nombre no basta para entrar. Crea una contraseña y
                protege tus puntos, tu foto, tus misiones y todo tu historial.
              </p>
            </div>
            <AuthForm onReady={refresh} />
          </div>
        ) : (
          <>
            <header className={styles.hero}>
              <div className={styles.avatarCluster}>
                <span className={styles.avatarHalo} aria-hidden="true" />
                <span className={styles.avatarRing} aria-hidden="true" />
                <div className={styles.avatarFrame}>
                  {acc.profilePhoto ? (
                    // La foto ya llega comprimida a 320×320 desde el editor.
                    <img
                      src={acc.profilePhoto}
                      alt={`Foto de perfil de ${acc.username}`}
                      className={styles.avatarImage}
                      draggable={false}
                    />
                  ) : (
                    <span className={styles.avatarFallback} aria-hidden="true">
                      👤
                    </span>
                  )}
                </div>
                <span className={styles.verifiedDot} title="Cuenta protegida">
                  ✓
                </span>
              </div>

              <div className={styles.identity}>
                <p className={styles.eyebrow}>TU PERFIL</p>
                <h1 className={styles.username} title={acc.username}>
                  {acc.username}
                </h1>
                <p className={styles.member}>
                  Miembro desde{" "}
                  {new Date(acc.createdAt).toLocaleDateString("es-ES", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
                <span className={styles.secureLine}>🔒 Contraseña protegida</span>
              </div>

              <button
                type="button"
                className={`bounce-click ${styles.logoutButton}`}
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? (
                  <span className={styles.logoutSpinner} aria-hidden="true" />
                ) : (
                  <span aria-hidden="true">↪</span>
                )}
                {loggingOut ? "Saliendo…" : "Cerrar sesión"}
              </button>
            </header>

            <section className={styles.stats} aria-label="Resumen de tu cuenta">
              <div className={styles.statCard}>
                <div className={styles.statTop}>
                  <span className={styles.statLabel}>Puntos</span>
                  <span className={styles.statIcon} aria-hidden="true">
                    ⭐
                  </span>
                </div>
                <p className={styles.statValue}>
                  {profile?.points ?? 0}
                  <span>pts</span>
                </p>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statTop}>
                  <span className={styles.statLabel}>Racha</span>
                  <span className={styles.statIcon} aria-hidden="true">
                    🔥
                  </span>
                </div>
                <p className={styles.statValue}>
                  {profile?.missions.completedDays ?? 0}
                  <span>de {MISSION_DAYS}</span>
                </p>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statTop}>
                  <span className={styles.statLabel}>Códigos</span>
                  <span className={styles.statIcon} aria-hidden="true">
                    🎟️
                  </span>
                </div>
                <p className={styles.statValue}>
                  {profile?.codes.total ?? 0}
                  <span>vistos</span>
                </p>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statTop}>
                  <span className={styles.statLabel}>Descargas</span>
                  <span className={styles.statIcon} aria-hidden="true">
                    📥
                  </span>
                </div>
                <p className={styles.statValue}>
                  {acc.downloads || 0}
                  <span>apps</span>
                </p>
              </div>
            </section>

            <nav className={styles.tabs} aria-label="Secciones de la cuenta">
              {[
                { key: "perfil" as const, label: "👤 Perfil" },
                { key: "codigos" as const, label: "🎟️ Códigos" },
                { key: "misiones" as const, label: "🔥 Misiones" },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`${styles.tab} ${tab === item.key ? styles.tabActive : ""}`}
                  onClick={() => setTab(item.key)}
                  aria-current={tab === item.key ? "page" : undefined}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <section key={tab} className={styles.panel}>
              {tab === "perfil" && (
                <>
                  <h2 className={styles.sectionTitle}>Tu tarjeta de jugador</h2>
                  <ProfileEditor />
                  <AccountSecurity />
                  {active && (
                    <div className={styles.skipBanner}>
                      <span aria-hidden="true">⚡</span>
                      <span>
                        Acceso directo activo: te quedan <b>{mins} min</b> sin
                        pasos en las descargas.
                      </span>
                    </div>
                  )}
                </>
              )}

              {tab === "codigos" && (
                <>
                  <h2 className={styles.sectionTitle}>Tus códigos</h2>
                  <SkipBanner />
                  <CodeRedeem />

                  <div className={styles.generatorCard}>
                    <h3 className={styles.cardTitle}>🎁 Generar código de puntos</h3>
                    <p className={styles.cardText}>
                      Entra por el link de alpha, completa los anuncios y recibe
                      un código de un solo uso. Después canjéalo en el ranking:
                      el normal da <b>2 puntos</b> y el especial da{" "}
                      <b>3 o 4 puntos</b>.
                    </p>
                    <div className={styles.actions}>
                      <a
                        href="/api/codes/go"
                        className={`bounce-click ${styles.action} ${styles.actionGold}`}
                      >
                        🎟️ Generador normal (2 pts)
                      </a>
                      <a
                        href="/api/codes/go?method=bonus"
                        className={`bounce-click ${styles.action} ${styles.actionPurple}`}
                      >
                        ⭐ Especial (3-4 pts)
                      </a>
                    </div>
                  </div>

                  <div className={`${styles.generatorCard} ${styles.generatorCardPurple}`}>
                    <h3 className={styles.cardTitle}>🔥 Misiones diarias</h3>
                    <p className={styles.cardText}>
                      Completa 5 misiones al día durante 7 días. Elige entre 80
                      Robux o 100 diamantes y usa tus códigos para avanzar la
                      racha.
                    </p>
                    <Link
                      href="/misiones"
                      className={`bounce-click ${styles.action} ${styles.actionPurple}`}
                    >
                      Ir a mis misiones
                    </Link>
                  </div>

                  <div className={styles.generatorCard}>
                    <h3 className={styles.cardTitle}>
                      🔗 Saltar pasos durante 30 minutos
                    </h3>
                    <p className={styles.cardText}>
                      Si completaste los enlaces de ShortLinks, activa aquí el
                      acceso directo temporal para todas las descargas.
                    </p>
                    <button
                      type="button"
                      onClick={handleShortlinks}
                      className={`bounce-click ${styles.action} ${styles.actionGold} ${styles.actionWide}`}
                    >
                      ⚡ Activar 30 min sin pasos
                    </button>
                  </div>
                </>
              )}

              {tab === "misiones" && (
                <>
                  <h2 className={styles.sectionTitle}>Tu racha diaria</h2>
                  <div className={styles.generatorCard}>
                    <h3 className={styles.cardTitle}>🔥 Racha de 7 días</h3>
                    <p className={styles.cardText}>
                      {profile?.missions.started
                        ? `Llevas ${profile.missions.completedDays} de ${MISSION_DAYS} días completados.`
                        : "Todavía no has empezado. Elige tu recompensa y completa 5 misiones al día."}
                    </p>

                    <div className={styles.missionFlameRow} aria-label="Días de la racha">
                      {Array.from({ length: MISSION_DAYS }, (_, index) => {
                        const day = index + 1;
                        const done =
                          day <= (profile?.missions.completedDays ?? 0);
                        const current =
                          Boolean(profile?.missions.started) &&
                          !profile?.missions.completed &&
                          day === (profile?.missions.completedDays ?? 0) + 1;
                        return (
                          <span
                            key={day}
                            className={`${styles.missionFlame} ${
                              done ? styles.missionFlameDone : ""
                            } ${current ? styles.missionFlameCurrent : ""}`}
                            title={`Día ${day}`}
                          >
                            <span aria-hidden="true">{done ? "🔥" : "🕯️"}</span>
                            <small>D{day}</small>
                          </span>
                        );
                      })}
                    </div>

                    {profile?.missions.reward ? (
                      <p className={styles.cardText}>
                        Recompensa elegida:{" "}
                        <strong>
                          {missionRewardIcon(profile.missions.reward)}{" "}
                          {missionRewardLabel(profile.missions.reward)}
                        </strong>
                        {profile.missions.completed
                          ? profile.missions.rewardStatus === "delivered"
                            ? " · Entregada ✅"
                            : " · En revisión ⏳"
                          : ""}
                      </p>
                    ) : (
                      <p className={styles.cardText}>
                        Recompensa: 80 Robux o 100 diamantes.
                      </p>
                    )}

                    <div className={styles.actions}>
                      <Link
                        href="/misiones"
                        className={`bounce-click ${styles.action} ${styles.actionPurple}`}
                      >
                        {profile?.missions.started
                          ? "Continuar mi racha"
                          : "Empezar mi racha"}
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </section>
          </>
        )}

        <div className={styles.footer}>
          <Link
            href="/"
            className={`bounce-click ${styles.backLink}`}
          >
            ← Seguir explorando apps
          </Link>
        </div>
      </main>
    </div>
  );
}
