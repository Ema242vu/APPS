import Link from "next/link";

export const MICROG_REQUIRED_SLUGS = ["youtube", "youtube-music", "youtube-premium-2026"];

export function requiresMicroG(slug: string): boolean {
  return MICROG_REQUIRED_SLUGS.includes(slug);
}

export default function MicroGNotice({ appName }: { appName: string }) {
  return (
    <div
      style={{
        padding: "16px",
        borderRadius: "16px",
        backgroundColor: "#fffbeb",
        border: "1px solid #fcd34d",
        marginBottom: "16px",
        textAlign: "center",
      }}
    >
      <p
        style={{
          margin: "0 0 6px",
          fontSize: "14px",
          fontWeight: 700,
          color: "#92400e",
        }}
      >
        ⚠️ Requiere MicroG (obligatorio)
      </p>
      <p
        style={{
          margin: "0 0 12px",
          fontSize: "12px",
          lineHeight: 1.5,
          color: "#92400e",
        }}
      >
        Para que {appName} funcione, debes instalar MicroG sí o sí antes de abrir la app o
        iniciar sesión con tu cuenta de Google.
      </p>
      <Link
        href="/apps/microg"
        className="bounce-click"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px",
          width: "100%",
          padding: "13px 18px",
          borderRadius: "50px",
          backgroundColor: "#f59e0b",
          color: "#ffffff",
          fontWeight: 700,
          fontSize: "13px",
          textDecoration: "none",
          boxSizing: "border-box",
          boxShadow: "0 4px 14px rgba(245, 158, 11, 0.35)",
        }}
      >
        🤖 Instalar MicroG
      </Link>
    </div>
  );
}
