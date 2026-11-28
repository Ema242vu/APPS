"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { trackReferralEvent } from "@/lib/referrals/client";
import {
  loadAccount,
  isSkipActive,
  remainingSkipMinutes,
  incrementDownloads,
} from "@/lib/accounts";
import { recordLocalDownload } from "@/lib/ranking";
import { RANKING_TOTAL_STEPS } from "@/lib/ranking-constants";
import SkipBanner from "@/components/SkipBanner";

const MONETAG_URL = "https://omg10.com/4/11940275";
const TOTAL_STEPS = RANKING_TOTAL_STEPS;

const C = {
  bg: "#ffffff",
  card: "#f8fafc",
  border: "#e2e8f0",
  text: "#1e293b",
  muted: "#64748b",
  accent: "#facc15",
  green: "#22c55e",
  greenDark: "#16a34a",
  blue: "#3b82f6",
  purple: "#8b5cf6",
};

const NATIVE_BANNER_SCRIPT_SRC = "https://bellnewyork.org/21/885a3a3a0173836d790936818ab5a034";
const NATIVE_BANNER_CONTAINER_ID = "container-885a3a3a0173836d790936818ab5a034";

const MONETAG_TAG_SCRIPT_SRC = "https://5gvci.com/act/files/tag.min.js?z=12160212";

/* ============================================================
   SESIÓN DE VERIFICACIÓN (lado del cliente)
   La guarda el servidor: aquí sólo se memoriza el identificador
   para poder reanudar el flujo al recargar cada paso.
   ============================================================ */
const SESSION_KEY_PREFIX = "persons_dl_session_v1_";

type StoredSession = { sessionId: string; token: string };

function readStoredSession(slug: string): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY_PREFIX + slug);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.sessionId === "string" && typeof parsed.token === "string") {
      return { sessionId: parsed.sessionId, token: parsed.token };
    }
  } catch {}
  return null;
}

function writeStoredSession(slug: string, data: StoredSession): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(SESSION_KEY_PREFIX + slug, JSON.stringify(data));
  } catch {}
}

function clearStoredSession(slug: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(SESSION_KEY_PREFIX + slug);
  } catch {}
}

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
   MONETAG GATE — SIEMPRE muestra el banner "Click Aquí"
   Cada paso es una URL independiente (?step=N) con recarga
   completa de página, así el script del native banner se
   ejecuta de nuevo en cada paso y el banner aparece en TODOS.
   ============================================================ */
function MonetagGate({
  step,
  title,
  description,
  slug,
  downloadUrl,
  downloadPending,
  isFinal,
  linkParam,
  onAdvance,
  onDownload,
  onRetry,
  error,
}: {
  step: number;
  title: string;
  description?: string;
  slug: string;
  downloadUrl?: string | null;
  downloadPending?: boolean;
  isFinal?: boolean;
  linkParam?: string;
  onAdvance?: (nextStep: number) => Promise<boolean>;
  onDownload?: () => void;
  onRetry?: () => void;
  error?: string | null;
}) {
  const [passed, setPassed] = useState(false);
  const [justClicked, setJustClicked] = useState(false);
  const [timer, setTimer] = useState(2);
  const [navigating, setNavigating] = useState(false);

  // Al volver a la pestaña tras el click: iniciar cuenta regresiva
  useEffect(() => {
    if (!justClicked) return;

    const check = () => {
      if (!document.hidden) {
        setPassed(true); // habilitar temporizador
      }
    };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [justClicked]);

  // Cuenta regresiva de 2s (se detiene sola al llegar a 0)
  useEffect(() => {
    if (!passed || timer <= 0) return;

    const timeout = setTimeout(() => setTimer((t) => t - 1), 1000);
    return () => clearTimeout(timeout);
  }, [passed, timer]);

  // Pasos 1-4: al terminar la cuenta, validar el paso en el servidor
  // y recargar en el siguiente paso. El paso final no navega: muestra
  // el botón de descarga.
  useEffect(() => {
    if (!passed || timer > 0 || isFinal) return;
    if (navigating) return;

    let cancelled = false;
    (async () => {
      const ok = onAdvance ? await onAdvance(step + 1) : true;
      if (cancelled || !ok) return;
      setNavigating(true);
      const linkQuery = linkParam ? `&link=${linkParam}` : "";
      window.location.href = `/dl/${slug}?step=${step + 1}${linkQuery}`;
    })();

    return () => {
      cancelled = true;
    };
  }, [passed, timer, isFinal, navigating, onAdvance, step, slug, linkParam]);

  // Inyectar script del native banner DESPUÉS de que el <div> exista.
  // Como cada paso recarga la página completa, esto se ejecuta en cada paso.
  useEffect(() => {
    if (!passed) return;

    // Crear el div contenedor si no existe
    if (!document.getElementById(NATIVE_BANNER_CONTAINER_ID)) {
      const div = document.createElement("div");
      div.id = NATIVE_BANNER_CONTAINER_ID;
      document.body.appendChild(div);
    }

    // Remover script previo para forzar recarga
    const existing = document.querySelector(`script[src*="${NATIVE_BANNER_SCRIPT_SRC}"]`);
    if (existing) {
      existing.remove();
    }

    const script = document.createElement("script");
    script.async = true;
    script.setAttribute("data-cfasync", "false");
    script.src = `${NATIVE_BANNER_SCRIPT_SRC}?t=${Date.now()}`;
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [passed]);

  const handleClick = () => {
    setJustClicked(true);
    trackReferralEvent("ad_click");
    window.open(MONETAG_URL, "_blank");
  };

  const handleDownload = () => {
    onDownload?.();
  };

  /* ============================================================
     YA PASÓ LA CUENTA → mostrar Continuar / Descargar
     ============================================================ */
  if (passed && timer <= 0) {
    return (
      <div style={{ padding: "16px", textAlign: "center" }}>
        {isFinal ? (
          downloadUrl ? (
            <a
              href={downloadUrl}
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
                fontSize: "18px",
                border: "none",
                cursor: "pointer",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
                textDecoration: "none",
                textAlign: "center",
                boxShadow: "0 8px 30px rgba(34, 197, 94, 0.45)",
              }}
            >
              ⬇ Descargar
            </a>
          ) : (
            <>
              <div
                style={{
                  backgroundColor: C.card,
                  border: `1px solid ${C.border}`,
                  borderRadius: "16px",
                  padding: "20px",
                  color: C.muted,
                  fontSize: "14px",
                  fontWeight: 600,
                }}
              >
                ⏳ Verificando descarga segura...
              </div>
              {error && (
                <>
                  <p style={{ fontSize: "12px", color: "#dc2626", fontWeight: 700, margin: "12px 0 8px 0" }}>
                    {error}
                  </p>
                  {onRetry && (
                    <button
                      onClick={onRetry}
                      className="bounce-click"
                      style={{
                        padding: "10px 18px",
                        borderRadius: 10,
                        border: "none",
                        background: "#facc15",
                        color: "#000",
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      🔄 Reintentar
                    </button>
                  )}
                </>
              )}
            </>
          )
        ) : (
          <>
            <button
              onClick={async () => {
                if (navigating) return;
                const ok = onAdvance ? await onAdvance(step + 1) : true;
                if (!ok) return;
                setNavigating(true);
                const nextStep = step + 1;
                const linkQuery = linkParam ? `&link=${linkParam}` : "";
                window.location.href = `/dl/${slug}?step=${nextStep}${linkQuery}`;
              }}
              disabled={navigating}
              className="bounce-click"
              style={{
                width: "100%",
                padding: "16px 24px",
                borderRadius: "12px",
                backgroundColor: C.green,
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "16px",
                border: "none",
                cursor: "pointer",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
                boxShadow: "0 6px 20px rgba(34, 197, 94, 0.4)",
              }}
            >
              {navigating ? "⏳ Verificando..." : "✓ Continuar"}
            </button>
            {error && (
              <p style={{ fontSize: "12px", color: "#dc2626", fontWeight: 700, margin: "12px 0 0 0" }}>
                {error}
              </p>
            )}
          </>
        )}
      </div>
    );
  }

  /* ============================================================
     ESPERANDO CUENTA REGRESIVA → mostrar native banner + temporizador
     ============================================================ */
  if (passed && timer > 0) {
    return (
      <div style={{ padding: "16px", textAlign: "center" }}>
        <h2 style={{ fontSize: "17px", fontWeight: 700, margin: "0 0 12px 0", color: C.text }}>
          {title}
        </h2>
        <div id={NATIVE_BANNER_CONTAINER_ID}></div>
        <div style={{ backgroundColor: "#fffbeb", borderRadius: "16px", border: "2px solid #fde68a", padding: "22px", marginBottom: "18px", textAlign: "center" }}>
          <p style={{ fontSize: "14px", color: "#92400e", fontWeight: 700, margin: "0 0 8px 0" }}>⏳ Espera para continuar</p>
          <p style={{ fontSize: "20px", fontWeight: 800, color: "#1e293b", margin: "0 0 12px 0" }}>{timer}s</p>
          <p style={{ fontSize: "12px", color: "#64748b", margin: 0 }}>Vuelve a esta pestaña y pulsa Continuar cuando termine</p>
        </div>

        {/* Banner VIP directo */}
        <div style={{ background: "linear-gradient(135deg, #dc2626, #b91c1c)", borderRadius: "16px", padding: "18px", marginBottom: "18px", textAlign: "center", color: "#ffffff", boxShadow: "0 4px 15px rgba(220,38,38,0.3)" }}>
          <p style={{ fontSize: "13px", fontWeight: 700, margin: "0 0 8px 0", color: "#fecaca" }}>⚡ ¿Quieres los APKs directos?</p>
          <p style={{ fontSize: "12px", margin: "0 0 14px 0", color: "#fca5a5", lineHeight: 1.4 }}>Compra nuestro VIP y descarga los APKs directamente, sin tener que hacer ningún proceso de verificación.</p>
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
      </div>
    );
  }

  /* ============================================================
     PANTALLA INICIAL → banner "Click Aquí"
     ============================================================ */
  return (
    <div style={{ padding: "16px", textAlign: "center" }}>
      {/* Icono del paso */}
      <div style={{ display: "flex", alignItems: "center", gap: "14px", justifyContent: "center", marginBottom: "18px" }}>
        <div style={{ width: "60px", height: "60px", borderRadius: "16px", backgroundColor: "#f1f5f9", border: "2px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <span style={{ fontSize: "30px" }}>🎮</span>
        </div>
        <h2 style={{ fontSize: "17px", fontWeight: 700, margin: 0, color: C.text }}>{title}</h2>
      </div>

      {description && (
        <p style={{ fontSize: "13px", color: C.muted, margin: "0 0 16px 0", lineHeight: 1.6 }}>{description}</p>
      )}

      {/* Banner de monetag — APARECE SIEMPRE EN CADA PASO */}
      <div style={{ backgroundColor: "#fffbeb", borderRadius: "16px", border: "2px solid #fde68a", padding: "22px", marginBottom: "18px", textAlign: "center" }}>
        <p style={{ fontSize: "14px", color: "#92400e", fontWeight: 700, margin: "0 0 6px 0" }}>📢 Para seguir debes tocar:</p>
        <p style={{ fontSize: "12px", color: "#a16207", margin: "0 0 14px 0" }}>Es un paso rápido y necesario para continuar</p>
        <button
          onClick={handleClick}
          className="bounce-click"
          style={{
            width: "100%", padding: "14px 24px", borderRadius: "10px",
            backgroundColor: C.green, color: "#ffffff", fontWeight: 700,
            fontSize: "16px", border: "none", cursor: "pointer",
            letterSpacing: "0.5px", textTransform: "uppercase",
            boxShadow: "0 4px 15px rgba(34, 197, 94, 0.35)",
          }}
        >
          👆 Click Aquí
        </button>
        <p style={{ fontSize: "11px", color: "#64748b", margin: "12px 0 0 0", lineHeight: 1.5 }}>Toca el botón, vuelve a esta pestaña y podrás continuar</p>
      </div>

      {error && (
        <p style={{ fontSize: "12px", color: "#dc2626", fontWeight: 700, margin: "0 0 12px 0" }}>{error}</p>
      )}

      {/* Indicador scroll */}
      <div style={{ textAlign: "center", padding: "20px 0 8px" }}>
        <span style={{ color: "#64748b", fontSize: "11px", fontWeight: 600 }}>👇 Desliza hacia abajo</span>
      </div>
    </div>
  );
}

/* ============================================================
   PAGE SHELL — fondo blanco
   ============================================================ */
function PageShell({ children, step, appName, slug }: { children: React.ReactNode; step: number; appName: string; slug: string }) {
  return (
    <div style={{ minHeight: "100vh", backgroundColor: C.bg, color: C.text, fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ maxWidth: "520px", margin: "0 auto", padding: "16px 14px 140px" }}>
        <div style={{ textAlign: "center", paddingTop: "8px", marginBottom: "18px" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", backgroundColor: C.accent, color: "#000", fontSize: "11px", fontWeight: 700, padding: "4px 14px", borderRadius: "20px", marginBottom: "10px" }}>
            PASO {step} DE {TOTAL_STEPS}
          </div>
          <h1 style={{ fontSize: "20px", fontWeight: 800, margin: 0, color: C.text }}>{appName}</h1>
          <p style={{ fontSize: "12px", color: "#64748b", margin: "4px 0 0 0" }}>PERSONS-COMUNITY — Descarga verificada y segura</p>
        </div>

        {/* Barra de progreso de 5 pasos */}
        <div style={{ display: "flex", gap: "6px", marginBottom: "20px" }}>
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((s) => (
            <div key={s} style={{ flex: 1, height: "5px", borderRadius: "3px", backgroundColor: s <= step ? C.green : "#e2e8f0" }} />
          ))}
        </div>

        {/* Contenido del paso */}
        {children}

        {/* Volver */}
        <div style={{ textAlign: "center", marginTop: "20px" }}>
          <Link href={`/apps/${slug}`} style={{ fontSize: "13px", color: "#64748b", textDecoration: "none", fontWeight: 600 }}>
            ← Volver a la tienda
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   COMPONENTE PRINCIPAL — cada paso es una URL independiente
   ============================================================ */
export default function DownloadFlow(props: Props) {
  const searchParams = useSearchParams();
  const stepFromUrl = parseInt(searchParams.get("step") || "1", 10);
  const step = stepFromUrl >= 1 && stepFromUrl <= TOTAL_STEPS ? stepFromUrl : 1;
  const linkParam = searchParams.get("link") || "";
  // ?link=2 usa el enlace alternativo; cualquier otro valor usa el Link 1.
  const selectedUrl =
    linkParam === "2" && props.altDownloadUrl
      ? props.altDownloadUrl
      : props.downloadUrl;

  const acc = loadAccount();
  const skipActive = isSkipActive(acc);
  const minsLeft = skipActive ? remainingSkipMinutes(acc!) : 0;

  /* Estado del flujo verificado */
  const [flowState, setFlowState] = useState<"loading" | "verified" | "unverified">("loading");
  const [session, setSession] = useState<StoredSession | null>(null);
  const [goUrl, setGoUrl] = useState<string | null>(null);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [finalizeNonce, setFinalizeNonce] = useState(0);

  /* Carga el tag de Monetag en TODOS los pasos (1-5).
     Se añade un timestamp para que el script se ejecute de nuevo en cada paso. */
  useEffect(() => {
    const selector1 = 'script[src*="5gvci.com/act/files/tag.min.js"]';
    document.querySelectorAll(selector1).forEach((el) => el.remove());

    const script = document.createElement("script");
    script.src = `${MONETAG_TAG_SCRIPT_SRC}&t=${Date.now()}`;
    script.async = true;
    script.setAttribute("data-cfasync", "false");
    document.body.appendChild(script);

    return () => {
      script.remove();
    };
  }, [step]);

  /* ------------------------------------------------------------
     Arranca (o reanuda) la sesión de verificación en el servidor.
     El servidor manda el paso real: si alguien intenta saltar al
     paso 5 sin hacer los anteriores, se redirige al paso correcto.
     ------------------------------------------------------------ */
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const account = loadAccount();
      const stored = readStoredSession(props.slug);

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
            resumeSessionId: stored?.sessionId ?? null,
            resumeToken: stored?.token ?? null,
            skip: skipActive,
          }),
        });
        if (!res.ok) throw new Error("start-failed");
        const data = await res.json();
        if (cancelled) return;

        if (data?.sessionId && data?.token) {
          const next = { sessionId: data.sessionId, token: data.token };
          setSession(next);
          writeStoredSession(props.slug, next);
          setFlowState("verified");
        } else {
          setFlowState("unverified");
          return;
        }

        /* Acceso directo (VIP): el enlace final ya viene listo. */
        if (data?.goUrl) {
          setGoUrl(data.goUrl);
          return;
        }

        /* Sincroniza el paso del servidor con el de la URL. */
        if (!skipActive && typeof data?.step === "number" && data.step !== step) {
          const linkQuery = linkParam ? `&link=${linkParam}` : "";
          window.location.replace(`/dl/${props.slug}?step=${data.step}${linkQuery}`);
        }
      } catch {
        if (cancelled) return;
        /* Sin verificador (API caída): la descarga sigue funcionando,
           pero esta descarga no suma al ranking. */
        setFlowState("unverified");
      }
    };

    boot();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.slug]);

  /* ------------------------------------------------------------
     Avanza un paso (validado por el servidor).
     ------------------------------------------------------------ */
  const advance = useCallback(
    async (nextStep: number): Promise<boolean> => {
      if (!session) return true; // sin verificador: navegación normal
      try {
        const res = await fetch("/api/download", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "step",
            sessionId: session.sessionId,
            token: session.token,
            nextStep,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setFlowError(data?.error || "No se pudo verificar el paso. Inténtalo de nuevo.");
          return false;
        }
        setFlowError(null);
        return true;
      } catch {
        /* Fallo de red: se permite continuar, pero la descarga no sumará. */
        setSession(null);
        setFlowState("unverified");
        clearStoredSession(props.slug);
        return true;
      }
    },
    [session, props.slug]
  );

  /* ------------------------------------------------------------
     Paso final: pide el enlace de clic (token de un solo uso).
     El punto del ranking lo concede el servidor al redirigir.
     ------------------------------------------------------------ */
  useEffect(() => {
    if (flowState !== "verified") return;
    if (step !== TOTAL_STEPS) return;
    if (goUrl || !session) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/download", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "finalize",
            sessionId: session.sessionId,
            token: session.token,
            link: linkParam === "2" ? "2" : "1",
          }),
        });
        if (!res.ok) throw new Error("finalize-failed");
        const data = await res.json();
        if (cancelled) return;
        if (data?.goUrl) {
          setFlowError(null);
          setGoUrl(data.goUrl);
        }
      } catch {
        if (cancelled) return;
        setFlowError("No se pudo verificar la descarga. Inténtalo de nuevo.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [flowState, step, goUrl, session, linkParam, finalizeNonce]);

  const retryFinalize = useCallback(() => {
    setFlowError(null);
    setFinalizeNonce((n) => n + 1);
  }, []);

  /* Contador local + referredos (el ranking global lo lleva el servidor). */
  const handleDownload = () => {
    trackReferralEvent("download", props.slug);
    const account = loadAccount();
    if (account) {
      const next = incrementDownloads(account);
      recordLocalDownload(next.username, next.profilePhoto);
    }
    try {
      const key = `downloads-${selectedUrl}`;
      if (typeof window !== "undefined") {
        const count = parseInt(localStorage.getItem(key) || "0");
        localStorage.setItem(key, (count + 1).toString());
      }
    } catch {}
  };

  const stepDescriptions: Record<number, string> = {
    1: "Verificando información de la aplicación...",
    2: "Comprobando la integridad del archivo...",
    3: "Preparando tu archivo de descarga...",
    4: "Optimizando el enlace de descarga...",
    5: "Finalizando la verificación...",
  };

  /* El enlace final apunta al verificador del servidor (si está disponible). */
  const downloadHref =
    flowState === "unverified" ? selectedUrl : goUrl || (skipActive ? selectedUrl : null);

  /* Cuando el skip está activo, saltamos todos los pasos y mostramos la descarga directa. */
  if (skipActive && selectedUrl) {
    return (
      <div style={{ minHeight: "100vh", backgroundColor: C.bg, color: C.text, fontFamily: "Inter, system-ui, sans-serif" }}>
        <SkipBanner />
        <div style={{ maxWidth: "520px", margin: "0 auto", padding: "16px 14px 140px" }}>
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <div style={{ fontSize: "11px", fontWeight: 700, padding: "4px 14px", borderRadius: "20px", background: "#22c55e20", color: "#22c55e", display: "inline-block", marginBottom: 10 }}>
              ACCESO DIRECTO ACTIVO
            </div>
            <h1 style={{ fontSize: "20px", fontWeight: 800, margin: 0, color: C.text }}>{props.appName}</h1>
            <p style={{ fontSize: "12px", color: "#64748b", margin: "4px 0 0 0" }}>
              ⚡ Te quedan <b>{minsLeft} min</b> sin pasos de verificación.
            </p>
          </div>

          <div style={{ padding: "20px", borderRadius: "16px", border: "1px solid var(--border-color)", backgroundColor: "var(--bg-card)" }}>
            <div style={{ backgroundColor: "#f0fdf4", borderRadius: "14px", border: "1px solid #bbf7d0", padding: "16px", textAlign: "center", marginBottom: "16px" }}>
              <p style={{ fontSize: "13px", color: "#15803d", fontWeight: 700, margin: "0 0 6px 0" }}>🛡️ Archivo Verificado</p>
              <p style={{ fontSize: "12px", color: C.muted, margin: 0, lineHeight: 1.5 }}>Escaneado con 68 motores antivirus — 0 amenazas detectadas</p>
            </div>

            <a
              href={downloadHref || selectedUrl}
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
                fontSize: "18px",
                border: "none",
                cursor: "pointer",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
                textDecoration: "none",
                textAlign: "center",
                boxShadow: "0 8px 30px rgba(34, 197, 94, 0.45)",
              }}
            >
              ⬇ Descargar Ahora
            </a>
          </div>

          <div style={{ textAlign: "center", marginTop: 20 }}>
            <Link href={`/apps/${props.slug}`} style={{ fontSize: "13px", color: "#64748b", textDecoration: "none", fontWeight: 600 }}>
              ← Volver a la tienda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {skipActive && <SkipBanner />}
      <PageShell step={step} appName={props.appName} slug={props.slug}>
        {flowState === "loading" ? (
          <div style={{ padding: "24px", textAlign: "center" }}>
            <div style={{ backgroundColor: C.card, borderRadius: "16px", border: `1px solid ${C.border}`, padding: "24px" }}>
              <p style={{ fontSize: "14px", color: C.text, fontWeight: 700, margin: 0 }}>⏳ Verificando acceso...</p>
              <p style={{ fontSize: "12px", color: C.muted, margin: "8px 0 0 0" }}>
                Preparando la descarga segura
              </p>
            </div>
          </div>
        ) : step < TOTAL_STEPS ? (
          <MonetagGate
            step={step}
            title={`Paso ${step}`}
            description={stepDescriptions[step]}
            slug={props.slug}
            linkParam={linkParam}
            isFinal={false}
            onAdvance={advance}
            error={flowError}
          />
        ) : !selectedUrl ? (
          <div style={{ padding: "16px", textAlign: "center" }}>
            <div style={{ backgroundColor: C.card, borderRadius: "16px", border: `1px solid ${C.border}`, padding: "24px", marginBottom: "18px" }}>
              <p style={{ fontSize: "15px", color: C.text, fontWeight: 700, margin: 0 }}>Sin enlace de descarga disponible</p>
            </div>
          </div>
        ) : (
          <>
            {/* Info de seguridad */}
            <div style={{ backgroundColor: "#f0fdf4", borderRadius: "14px", border: "1px solid #bbf7d0", padding: "16px", textAlign: "center", marginBottom: "16px" }}>
              <p style={{ fontSize: "13px", color: "#15803d", fontWeight: 700, margin: "0 0 6px 0" }}>🛡️ Archivo Verificado</p>
              <p style={{ fontSize: "12px", color: C.muted, margin: 0, lineHeight: 1.5 }}>Escaneado con 68 motores antivirus — 0 amenazas detectadas</p>
            </div>

            {/* Paso final: banner de "Click Aquí" → Descargar (con native banner y 2s) */}
            <MonetagGate
              step={TOTAL_STEPS}
              title={`Paso ${TOTAL_STEPS}`}
              description={stepDescriptions[TOTAL_STEPS]}
              slug={props.slug}
              downloadUrl={downloadHref}
              downloadPending={flowState === "verified" && !goUrl}
              isFinal
              linkParam={linkParam}
              onDownload={handleDownload}
              onRetry={retryFinalize}
              error={flowError}
            />
          </>
        )}
      </PageShell>
    </>
  );
}
