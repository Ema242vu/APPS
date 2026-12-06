"use client";

import type { JSX } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  loadStoredAccount,
  persistServerAccount,
  type ServerAccount,
} from "@/lib/accounts";
import styles from "./AuthForm.module.css";

type Mode = "login" | "register";

type AuthResponse = {
  ok?: boolean;
  account?: ServerAccount;
  error?: string;
  code?: string;
};

function passwordScore(password: string): number {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-ZÁÉÍÓÚÑ]/.test(password) && /[a-záéíóúñ]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(4, score);
}

export default function AuthForm({
  onReady,
}: {
  onReady?: () => void;
}): JSX.Element {
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [legacyName, setLegacyName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  /* Si había una cuenta antigua en este navegador, se ofrece
     protegerla con contraseña en lugar de empezar de cero. */
  useEffect(() => {
    const stored = loadStoredAccount();
    if (!stored?.username) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setUsername(stored.username);
    setLegacyName(stored.username);
    setMode("register");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const score = useMemo(() => passwordScore(password), [password]);

  const switchMode = (next: Mode) => {
    if (busy || next === mode) return;
    setMode(next);
    setErr("");
    setMsg("");
    setPassword("");
    setConfirm("");
  };

  const handle = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    setErr("");
    setMsg("");

    if (!username.trim()) {
      setErr("Escribe tu nombre de usuario.");
      return;
    }
    if (!password) {
      setErr("Escribe tu contraseña.");
      return;
    }
    if (mode === "register") {
      if (password.length < 8) {
        setErr("La contraseña debe tener al menos 8 caracteres.");
        return;
      }
      if (password !== confirm) {
        setErr("Las dos contraseñas no coinciden.");
        return;
      }
    }

    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthResponse;

      if (!res.ok || !data.ok || !data.account) {
        if (data.code === "SET_PASSWORD") {
          setMode("register");
          setErr(
            "Esta cuenta es antigua y todavía no tiene contraseña. Crea una aquí para protegerla."
          );
          return;
        }
        if (data.code === "ALREADY_PROTECTED") {
          setMode("login");
          setErr("Ese nombre ya tiene contraseña. Entra con ella.");
          return;
        }
        setErr(data.error || "No se pudo completar la operación.");
        return;
      }

      persistServerAccount(data.account);
      setMsg(
        mode === "login"
          ? `Sesión iniciada como ${data.account.username}.`
          : `Cuenta protegida. Bienvenido, ${data.account.username}.`
      );
      setPassword("");
      setConfirm("");
      onReady?.();
    } catch {
      setErr("No se pudo conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === "login"
      ? "Bienvenido de nuevo"
      : legacyName
        ? "Protege tu cuenta"
        : "Crea tu cuenta";

  const subtitle =
    mode === "login"
      ? "Entra con tu nombre y tu contraseña. Nadie puede usar tu cuenta sólo con tu nombre."
      : legacyName
        ? "Ponle una contraseña a tu cuenta de siempre. Conservarás tus puntos, foto, giros e historial."
        : "Elige un nombre y una contraseña. Tu cuenta quedará protegida desde el primer momento.";

  return (
    <section className={styles.card} aria-label="Acceso a tu cuenta">
      <div className={styles.iconWrap} aria-hidden="true">
        {mode === "login" ? "🔐" : "🛡️"}
      </div>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.subtitle}>{subtitle}</p>

      <div className={styles.switch} role="tablist" aria-label="Entrar o crear cuenta">
        <span className={styles.switchPill} data-mode={mode} aria-hidden="true" />
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          data-active={mode === "login"}
          className={styles.switchButton}
          onClick={() => switchMode("login")}
        >
          Entrar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          data-active={mode === "register"}
          className={styles.switchButton}
          onClick={() => switchMode("register")}
        >
          Crear / proteger
        </button>
      </div>

      {mode === "register" && legacyName && (
        <div className={styles.legacy}>
          <span aria-hidden="true">✨</span>
          <span>
            Vas a proteger <b>{legacyName}</b>. Tus datos actuales seguirán
            vinculados a ese nombre.
          </span>
        </div>
      )}

      <form className={styles.form} onSubmit={handle} noValidate>
        <div>
          <label className={styles.label} htmlFor="auth-username">
            Nombre de usuario
          </label>
          <div className={styles.inputWrap}>
            <span className={styles.inputIcon} aria-hidden="true">
              👤
            </span>
            <input
              id="auth-username"
              className={styles.input}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Tu nombre de usuario"
              autoComplete="username"
              maxLength={40}
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
            />
          </div>
        </div>

        <div>
          <label className={styles.label} htmlFor="auth-password">
            Contraseña
          </label>
          <div className={styles.inputWrap}>
            <span className={styles.inputIcon} aria-hidden="true">
              🔑
            </span>
            <input
              id="auth-password"
              className={styles.input}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === "login" ? "Tu contraseña" : "Mínimo 8 caracteres"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              maxLength={128}
            />
            <button
              type="button"
              className={styles.eye}
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? "🙈" : "👁️"}
            </button>
          </div>

          {mode === "register" && (
            <>
              <div className={styles.meter} aria-hidden="true">
                {[0, 1, 2, 3].map((index) => (
                  <span key={index} data-on={score > index} />
                ))}
              </div>
              <p className={styles.meterHint}>
                {password.length === 0
                  ? "Usa 8 caracteres o más. Mezclar letras, números y símbolos la hace más fuerte."
                  : score <= 1
                    ? "Contraseña débil"
                    : score === 2
                      ? "Contraseña aceptable"
                      : score === 3
                        ? "Contraseña fuerte"
                        : "Contraseña muy fuerte"}
              </p>
            </>
          )}
        </div>

        {mode === "register" && (
          <div>
            <label className={styles.label} htmlFor="auth-confirm">
              Repite la contraseña
            </label>
            <div className={styles.inputWrap}>
              <span className={styles.inputIcon} aria-hidden="true">
                🔒
              </span>
              <input
                id="auth-confirm"
                className={styles.input}
                type={showPassword ? "text" : "password"}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Otra vez"
                autoComplete="new-password"
                maxLength={128}
              />
            </div>
          </div>
        )}

        {err && (
          <p className={`${styles.alert} ${styles.alertError}`} role="alert">
            <span aria-hidden="true">⚠️</span>
            <span>{err}</span>
          </p>
        )}
        {msg && (
          <p className={`${styles.alert} ${styles.alertOk}`} role="status">
            <span aria-hidden="true">✅</span>
            <span>{msg}</span>
          </p>
        )}

        <button type="submit" className={styles.submit} disabled={busy}>
          {busy ? <span className={styles.spinner} aria-hidden="true" /> : null}
          {busy
            ? "Comprobando…"
            : mode === "login"
              ? "Entrar a mi cuenta"
              : legacyName
                ? "Proteger mi cuenta"
                : "Crear cuenta protegida"}
        </button>
      </form>

      <p className={styles.footnote}>
        🛡️ Tu contraseña se guarda cifrada. No hay recuperación por correo:
        guárdala en un lugar seguro.
      </p>
      <div className={styles.chips} aria-hidden="true">
        <span className={styles.chip}>🔒 Contraseña cifrada</span>
        <span className={styles.chip}>🍪 Sesión httpOnly</span>
        <span className={styles.chip}>🚫 Sin suplantaciones</span>
      </div>
    </section>
  );
}
