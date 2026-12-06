"use client";

import { useState } from "react";
import {
  persistServerAccount,
  type ServerAccount,
} from "@/lib/accounts";
import styles from "./cuenta.module.css";

export default function AccountSecurity() {
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    setOk("");

    if (!currentPassword) {
      setError("Escribe tu contraseña actual.");
      return;
    }
    if (newPassword.length < 8) {
      setError("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        account?: ServerAccount;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.account) {
        setError(data.error || "No se pudo cambiar la contraseña.");
        return;
      }

      persistServerAccount(data.account);
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      setOk("Contraseña actualizada. Las demás sesiones se han cerrado.");
      setOpen(false);
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.security} aria-label="Seguridad de la cuenta">
      <div className={styles.securityHead}>
        <span className={styles.shield} aria-hidden="true">
          🛡️
        </span>
        <div className={styles.securityCopy}>
          <p className={styles.securityTitle}>Cuenta protegida con contraseña</p>
          <p className={styles.securityText}>
            Sólo se puede entrar con tu contraseña, no con tu nombre.
          </p>
        </div>
        <button
          type="button"
          className={styles.securityToggle}
          onClick={() => {
            setOpen((value) => !value);
            setError("");
            setOk("");
          }}
        >
          {open ? "Cancelar" : "Cambiar"}
        </button>
      </div>

      {open && (
        <form className={styles.securityForm} onSubmit={submit}>
          <input
            className={styles.securityInput}
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            placeholder="Contraseña actual"
            autoComplete="current-password"
            maxLength={128}
          />
          <input
            className={styles.securityInput}
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="Nueva contraseña (mínimo 8)"
            autoComplete="new-password"
            maxLength={128}
          />
          <input
            className={styles.securityInput}
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder="Repite la nueva contraseña"
            autoComplete="new-password"
            maxLength={128}
          />
          <button className={styles.securitySubmit} type="submit" disabled={busy}>
            {busy ? "Actualizando…" : "Guardar nueva contraseña"}
          </button>
        </form>
      )}

      {error && (
        <p className={`${styles.securityMessage} ${styles.securityMessageError}`} role="alert">
          {error}
        </p>
      )}
      {ok && (
        <p className={`${styles.securityMessage} ${styles.securityMessageOk}`} role="status">
          {ok}
        </p>
      )}
    </section>
  );
}
