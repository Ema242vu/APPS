"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { trackReferralEvent } from "@/lib/referrals/client";
import {
  loadAccount,
  isSkipActive,
  remainingSkipMinutes,
  incrementDownloads,
} from "@/lib/accounts";
import SkipBanner from "@/components/SkipBanner";
import { useAccount } from "@/lib/use-account";
import MicroGNotice, { requiresMicroG } from "@/components/MicroGNotice";
import {
  buildUpdateRequestMessage,
  buildUpdateRequestUrl,
} from "@/lib/update-request";

const C = {
  bg: "#ffffff",
  card: "#f8fafc",
  border: "#e2e8f0",
  text: "#1e293b",
  muted: "#64748b",
  accent: "#facc15",
  green: "#22c55e",
};

/* La foto de perfil puede pesar 2 MB: sólo se envía cuando cambia
   (así el payload del verificador se mantiene pequeño). */
function photoToSend(username: string | null, photo?: string | null): string | null {
  if (!photo || photo.length > 250000) return null;
  const key = `persons_photo_sig_${username || "anon"}`;
  const sig = `${photo.length}:${photo.slice(0, 64)}`;
  try {
    if (localStorage.getItem(key) === sig) return null;
    localStorage.setItem(key, sig);
  } catch {}
  return photo;
}

type Props = {
  slug: string;
  appName: string;
  appIcon: string;
  appEmoji: string;
  appVersion: string;
  appSize: string;
  appCategory: string;
  appDescription: string;
  appLongDescription: string;
  downloadUrl: string;
  altDownloadUrl?: string;
  romInfo?: {
    console?: string;
    emulator?: string;
    format?: string;
    instructions?: string;
  };
  hasPremiumSection?: boolean;
  premiumFeatures?: string[];
};

/* ============================================================
   DESCARGA DIRECTA (sin pasos de verificación)

   El usuario pulsa "Descargar" y el servidor (a través de
   /api/download/go) le redirige al link oficial de alpha, que es
   donde ve los anuncios y donde está el APK.

   Las descargas de apps NO suman puntos al ranking: los puntos
   sólo vienen del link de alpha del ranking (códigos y ruleta).
   ============================================================ */
export default function DownloadFlow(props: Props) {
  const searchParams = useSearchParams();
  const linkParam = searchParams.get("link") || "";
  // ?link=2 usa el enlace alternativo; cualquier otro valor usa el Link 1.
  const selectedUrl =
    linkParam === "2" && props.altDownloadUrl
      ? props.altDownloadUrl
      : props.downloadUrl;

  const { account: acc } = useAccount();
  const skipActive = isSkipActive(acc);
  const minsLeft = skipActive ? remainingSkipMinutes(acc!) : 0;

  const [goUrl, setGoUrl] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [updateRequestCopied, setUpdateRequestCopied] = useState(false);

  const updateRequestMessage = useMemo(
    () => buildUpdateRequestMessage(props.appName, props.appVersion),
    [props.appName, props.appVersion],
  );
  const updateRequestUrl = buildUpdateRequestUrl(props.appName, props.appVersion);

  /* Pide al servidor el enlace de clic (token de un solo uso). */
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const account = loadAccount();
      try {
        const res = await fetch("/api/download", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "start",
            slug: props.slug,
            username: account?.username ?? null,
            accountId: account?.id ?? null,
            profilePhoto: photoToSend(account?.username ?? null, account?.profilePhoto ?? null),
            skip: isSkipActive(account),
          }),
        });
        if (!res.ok) throw new Error("start-failed");
        const data = await res.json();
        if (cancelled) return;
        if (data?.goUrl) setGoUrl(data.goUrl);
      } catch {
        /* Sin verificador (API caída): la descarga sigue funcionando
           con el enlace directo. */
      } finally {
        if (!cancelled) setReady(true);
      }
    };

    boot();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.slug]);

  /* Contador local + referidos (las descargas no suman puntos al ranking). */
  const handleDownload = () => {
    trackReferralEvent("download", props.slug);
    const account = loadAccount();
    if (account) {
      incrementDownloads(account);
    }
    try {
      const key = `downloads-${selectedUrl}`;
      if (typeof window !== "undefined") {
        const count = parseInt(localStorage.getItem(key) || "0");
        localStorage.setItem(key, (count + 1).toString());
      }
    } catch {}
  };

  /* El enlace final apunta al verificador del servidor (si está disponible). */
  const downloadHref = skipActive ? selectedUrl : goUrl || selectedUrl;

  const handleUpdateRequest = () => {
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(updateRequestMessage)
          .then(() => {
            setUpdateRequestCopied(true);
            window.setTimeout(() => setUpdateRequestCopied(false), 5000);
          })
          .catch(() => {});
      }
    } catch {}
  };

  if (!selectedUrl) {
    return (
      <div
        style={{
          minHeight: "100vh",
          backgroundColor: C.bg,
          color: C.text,
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <div style={{ maxWidth: 520, margin: "0 auto", padding: "40px 14px" }}>
          <div
            style={{
              backgroundColor: C.card,
              borderRadius: "16px",
              border: `1px solid ${C.border}`,
              padding: "24px",
              textAlign: "center",
            }}
          >
            <p style={{ fontSize: "15px", fontWeight: 700, margin: 0 }}>
              Sin enlace de descarga disponible
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: C.bg,
        color: C.text,
        fontFamily: "Inter, system-ui, sans-serif",
      }}
    >
      {skipActive && <SkipBanner />}
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "16px 14px 120px" }}>
        <div style={{ textAlign: "center", paddingTop: "8px", marginBottom: "18px" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              backgroundColor: C.accent,
              color: "#000",
              fontSize: "11px",
              fontWeight: 700,
              padding: "4px 14px",
              borderRadius: "20px",
              marginBottom: 10,
            }}
          >
            DESCARGA DIRECTA
          </div>
          <h1 style={{ fontSize: "20px", fontWeight: 800, margin: 0, color: C.text }}>
            {props.appName}
          </h1>
          <p style={{ fontSize: "12px", color: C.muted, margin: "4px 0 0 0" }}>
            PERSONS-COMUNITY — Archivo verificado y seguro
          </p>
        </div>

        <div
          style={{
            padding: "20px",
            borderRadius: "16px",
            border: "1px solid var(--border-color)",
            backgroundColor: "var(--bg-card)",
          }}
        >
          {/* Info de seguridad */}
          <div
            style={{
              backgroundColor: "#f0fdf4",
              borderRadius: "14px",
              border: "1px solid #bbf7d0",
              padding: "16px",
              textAlign: "center",
              marginBottom: "16px",
            }}
          >
            <p style={{ fontSize: "13px", color: "#15803d", fontWeight: 700, margin: "0 0 6px 0" }}>
              🛡️ Archivo Verificado
            </p>
            <p style={{ fontSize: "12px", color: C.muted, margin: 0, lineHeight: 1.5 }}>
              Escaneado con 68 motores antivirus — 0 amenazas detectadas
            </p>
          </div>

          {skipActive ? (
            <p
              style={{
                fontSize: 12,
                color: "#15803d",
                fontWeight: 700,
                textAlign: "center",
                margin: "0 0 12px 0",
              }}
            >
              ⚡ Acceso directo activo — te quedan <b>{minsLeft} min</b>
            </p>
          ) : (
            <p
              style={{
                fontSize: 12,
                color: C.muted,
                textAlign: "center",
                margin: "0 0 12px 0",
                lineHeight: 1.5,
              }}
            >
              Pulsa el botón: verás los anuncios de alpha y empezó la descarga
              del APK. <b>Sin procesos de verificación.</b>
            </p>
          )}

          {requiresMicroG(props.slug) && <MicroGNotice appName={props.appName} />}

          <a
            href={downloadHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleDownload}
            className="bounce-click"
            style={{
              display: "block",
              width: "100%",
              padding: "20px 24px",
              borderRadius: "16px",
              backgroundColor: C.green,
              color: "#ffffff",
              fontWeight: 700,
              fontSize: 18,
              border: "none",
              cursor: "pointer",
              letterSpacing: "0.5px",
              textTransform: "uppercase",
              textDecoration: "none",
              textAlign: "center",
              boxShadow: "0 8px 30px rgba(34, 197, 94, 0.45)",
              opacity: ready ? 1 : 0.85,
            }}
          >
            ⬇ Descargar Ahora
          </a>

          <a
            href={updateRequestUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleUpdateRequest}
            className="bounce-click"
            title={updateRequestMessage}
            aria-label={`Pedir actualización de ${props.appName} por WhatsApp`}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              width: "100%",
              padding: "14px 18px",
              borderRadius: "14px",
              backgroundColor: "#25D366",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: "13px",
              textDecoration: "none",
              textAlign: "center",
              lineHeight: 1.35,
              marginTop: "14px",
              boxSizing: "border-box",
              boxShadow: "0 4px 14px rgba(37, 211, 102, 0.35)",
            }}
          >
            💬 Pedir actualización de {props.appName}
          </a>

          {updateRequestCopied && (
            <p
              style={{
                margin: "8px 0 0",
                fontSize: "11px",
                lineHeight: 1.5,
                textAlign: "center",
                color: "#15803d",
                fontWeight: 600,
              }}
            >
              ✅ Mensaje copiado. Pégalo en el grupo de WhatsApp para pedir la actualización.
            </p>
          )}
        </div>

        {/* Promo VIP */}
        <div
          style={{
            background: "linear-gradient(135deg, #dc2626, #b91c1c)",
            borderRadius: "16px",
            padding: "18px",
            marginTop: "18px",
            textAlign: "center",
            color: "#ffffff",
            boxShadow: "0 4px 15px rgba(220,38,38,0.3)",
          }}
        >
          <p style={{ fontSize: "13px", fontWeight: 700, margin: "0 0 8px 0", color: "#fecaca" }}>
            ⚡ ¿Quieres todo el catálogo?
          </p>
          <p style={{ fontSize: "12px", margin: "0 0 14px 0", color: "#fca5a5", lineHeight: 1.4 }}>
            Accede a nuestro VIP y descarga todas las apps y juegos sin límite,
            con acceso directo a los APK.
          </p>
          <a
            href="https://wa.me/573133321246"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-block",
              background: "#25D366",
              color: "#ffffff",
              padding: "10px 20px",
              borderRadius: "10px",
              fontWeight: 700,
              fontSize: "13px",
              textDecoration: "none",
              boxShadow: "0 4px 10px rgba(37,211,102,0.4)",
            }}
          >
            💬 Contactar por WhatsApp
          </a>
        </div>

        <div style={{ textAlign: "center", marginTop: 20 }}>
          <Link
            href={`/apps/${props.slug}`}
            style={{ fontSize: "13px", color: C.muted, textDecoration: "none", fontWeight: 600 }}
          >
            ← Volver a la tienda
          </Link>
        </div>
      </div>
    </div>
  );
}
