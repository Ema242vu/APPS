"use client";

import type { JSX } from "react";
import { useState, useEffect } from "react";
import { updateProfile } from "@/lib/accounts";
import { compressProfilePhoto, syncProfilePhoto } from "@/lib/profile-photo";
import { useAccount } from "@/lib/use-account";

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

  const hasPhoto = acc.profilePhoto || photo;

  return (
    <div
      style={{
        padding: "16px",
        borderRadius: "16px",
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <h3 style={{ margin: "0 0 14px", fontSize: 16, fontWeight: 700 }}>🖼️ Tu perfil</h3>

      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: "50%",
            overflow: "hidden",
            border: `2px solid ${hasPhoto ? "#facc15" : "rgba(255,255,255,0.12)"}`,
            background: "#0b0c10",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {hasPhoto ? (
            <img src={photo || acc.profilePhoto!} alt="perfil" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <span style={{ fontSize: 34 }}>👤</span>
          )}
        </div>
        <div>
          <label style={{ display: "block", fontSize: 12, color: "#9ca3af", marginBottom: 6 }}>
            Foto de perfil (JPG/PNG/WebP, máx. 2 MB)
          </label>
          <input type="file" accept="image/*" onChange={handlePhoto} />
          <p style={{ margin: "6px 0 0", fontSize: 11, color: "#6b7280", lineHeight: 1.5 }}>
            Se recorta en cuadrado y se publica en el ranking.
          </p>
        </div>
      </div>

      <div style={{ marginBottom: 14 }}>
        <label style={{ display: "block", fontSize: 12, color: "#9ca3af", marginBottom: 6 }}>
          Descripción de tu cuenta
        </label>
        <textarea
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Cuenta algo sobre ti..."
          rows={3}
          style={{
            width: "100%",
            padding: "10px 14px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "#0b0c10",
            color: "#fff",
            fontSize: 14,
          }}
        />
      </div>

      {err && <p style={{ color: "#f87171", fontSize: 12, marginBottom: 10 }}>{err}</p>}
      {msg && <p style={{ color: "#34d399", fontSize: 12, marginBottom: 10 }}>{msg}</p>}

      <button
        onClick={save}
        disabled={saving}
        className="bounce-click"
        style={{
          width: "100%",
          padding: "12px",
          borderRadius: 10,
          border: "none",
          background: "#facc15",
          color: "#000",
          fontWeight: 700,
          cursor: saving ? "wait" : "pointer",
          opacity: saving ? 0.65 : 1,
          fontSize: 15,
        }}
      >
        {saving ? "Guardando..." : "Guardar perfil"}
      </button>
    </div>
  );
}
