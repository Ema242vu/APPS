"use client";

import type { JSX } from "react";
import { useState, useEffect } from "react";
import { updateProfile } from "@/lib/accounts";
import { compressProfilePhoto, syncProfilePhoto } from "@/lib/profile-photo";
import { useAccount } from "@/lib/use-account";
import styles from "./ProfileEditor.module.css";

export default function ProfileEditor(): JSX.Element {
  const { account: acc, ready, refresh } = useAccount();
  const [photo, setPhoto] = useState<string | null>(null);
  const [desc, setDesc] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  /* Cuando la cuenta termina de cargar (o cambia), rellenamos la
     descripción. Así el servidor y el cliente pintan lo mismo. */
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (acc) setDesc(acc.description || "");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [acc]);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErr("");
    setMsg("");
    try {
      const url = await compressProfilePhoto(file);
      setPhoto(url);
      setMsg("Foto lista. Pulsa Guardar perfil para publicarla.");
    } catch (error) {
      setErr(
        error instanceof Error
          ? error.message
          : "No se pudo procesar la imagen."
      );
    }
  };

  const save = async () => {
    if (!acc || saving) return;

    setSaving(true);
    setErr("");
    setMsg("");

    try {
      /* Si no se elige una foto nueva, se conserva la que ya había. */
      const nextPhoto = photo ?? acc.profilePhoto;
      const next = updateProfile(acc, {
        profilePhoto: nextPhoto,
        description: desc.trim() || undefined,
      });

      setPhoto(null);
      refresh();

      if (!next.profilePhoto) {
        setMsg("Perfil guardado.");
        return;
      }

      const published = await syncProfilePhoto(
        next.username,
        next.profilePhoto
      );
      if (published) {
        setMsg(
          "Perfil guardado. Tu foto ya se ve en el ranking y en tu perfil público."
        );
      } else {
        setErr(
          "Perfil guardado, pero la foto no se pudo publicar. Revisa tu conexión e inténtalo de nuevo."
        );
      }
    } finally {
      setSaving(false);
    }
  };

  if (!ready || !acc) return <div>Cargando cuenta...</div>;

  const hasPhoto = photo || acc.profilePhoto;

  return (
    <div className={styles.card}>
      <div className={styles.avatarRow}>
        <div className={styles.avatarWrap}>
          <span className={styles.avatarRing} aria-hidden="true" />
          <div className={styles.avatar}>
            {hasPhoto ? (
              <img
                src={hasPhoto}
                alt="Vista previa de tu foto de perfil"
                className={styles.avatarImage}
              />
            ) : (
              <span className={styles.avatarFallback} aria-hidden="true">
                👤
              </span>
            )}
          </div>
        </div>

        <div className={styles.avatarMeta}>
          <label className={styles.uploadLabel}>
            <span aria-hidden="true">📷</span>
            {hasPhoto ? "Cambiar foto" : "Elegir foto"}
            <input
              type="file"
              accept="image/*"
              onChange={handlePhoto}
              className={styles.uploadInput}
            />
          </label>
          <p className={styles.hint}>
            JPG, PNG o WebP · máx. 2 MB. Se recorta en círculo y se publica en el
            ranking.
          </p>
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="profile-description">
          Descripción de tu cuenta
        </label>
        <textarea
          id="profile-description"
          value={desc}
          onChange={(event) => setDesc(event.target.value)}
          placeholder="Cuenta algo sobre ti…"
          rows={3}
          className={styles.textarea}
          maxLength={280}
        />
      </div>

      {err && (
        <p className={`${styles.message} ${styles.error}`} role="alert">
          {err}
        </p>
      )}
      {msg && (
        <p className={`${styles.message} ${styles.ok}`} role="status">
          {msg}
        </p>
      )}

      <button
        onClick={save}
        disabled={saving}
        type="button"
        className={`bounce-click ${styles.save}`}
      >
        {saving ? "Guardando…" : "Guardar perfil"}
      </button>
    </div>
  );
}
