"use client";

import { useState, useEffect } from "react";
import styles from "./test-banner.module.css";

const ACCOUNTUT_POPUNDER = `
<script data-cfasync="false" src="https://accountut.com/1/33ab1aec6ca6e01e7532fafba5246031"></script>
`;

const SOCIAL_BAR = `
<script data-cfasync="false" src="https://bellnewyork.org/14/5aac1f4975e7f31aaab5da82c9fbaee7"></script>
`;

const NATIVE_BANNER = `
<script async fetchpriority="high" data-cfasync="false" src="https://bellnewyork.org/21/b5b553459dec98aa8155f9908f7b15f5"></script>
<div id="container-b5b553459dec98aa8155f9908f7b15f5" style="min-height: 250px; width: 100%; max-width: 300px; margin: 0 auto; border: 1px dashed #ccc; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #999; font-size: 12px; background: #fafafa;">
  Native banner container
</div>
`;

const BANNER_IFRAME = `
<script>
  atOptions = {
    'key' : 'd2e1c53baf08ad8dd08c4d79944f6638',
    'format' : 'iframe',
    'height' : 250,
    'width' : 300,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bellnewyork.org/22/d2e1c53baf08ad8dd08c4d79944f6638"></script>
`;

// Push notification style ad
const PUSH_AD = `
<div style="font-family:system-ui; max-width:320px; background:#fff; border:1px solid #e5e5e5; border-radius:8px; overflow:hidden;">
  <div style="display:flex; align-items:center; padding:12px; border-bottom:1px solid #e5e5e5; background:#fafafa;">
    <div style="width:8px; height:8px; border-radius:50%; background:#22c55e; margin-right:8px;"></div>
    <span style="font-size:12px; font-weight:600; color:#333;">Notificación del sistema</span>
    <span style="margin-left:auto; font-size:11px; color:#999;">Ahora</span>
  </div>
  <div style="padding:12px;">
    <div style="font-size:14px; font-weight:600; margin-bottom:4px;">¡Tienes una nueva recompensa!</div>
    <div style="font-size:13px; color:#666; margin-bottom:12px;">Completa una misión más y gana 50 puntos extra.</div>
    <a href="#" style="display:inline-block; padding:8px 16px; background:#000; color:#fff; border-radius:6px; text-decoration:none; font-size:12px; font-weight:600;">Ver oferta</a>
  </div>
</div>
`;

// Native in-feed ad
const NATIVE_AD = `
<div style="font-family:system-ui; max-width:100%; background:#fff; border:1px solid #e5e5e5; border-radius:8px; overflow:hidden;">
  <div style="display:flex; align-items:center; padding:10px 12px; border-bottom:1px solid #e5e5e5;">
    <span style="font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; color:#999; background:#f5f5f5; padding:2px 6px; border-radius:4px;">Patrocinado</span>
  </div>
  <div style="display:flex; gap:12px; padding:12px;">
    <div style="width:80px; height:80px; border-radius:8px; background:#f0f0f0; flex-shrink:0;"></div>
    <div style="flex:1; min-width:0;">
      <div style="font-size:14px; font-weight:600; color:#333; margin-bottom:4px;">Descubre la mejor app de 2024</div>
      <div style="font-size:12px; color:#666; margin-bottom:8px;">Miles de usuarios ya la usan. Gratis por tiempo limitado.</div>
      <a href="#" style="font-size:12px; font-weight:600; color:#000; text-decoration:none; border-bottom:1px solid #000;">Instalar ahora</a>
    </div>
  </div>
</div>
`;

// Floating sticky banner (bottom)
const FLOATING_BAR = `
<div style="font-family:system-ui; position:fixed; bottom:0; left:0; right:0; max-width:480px; margin:0 auto; background:#000; border-top:1px solid #333; padding:10px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px; box-shadow:0 -4px 20px rgba(0,0,0,0.15); z-index:9999;">
  <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:0;">
    <div style="width:36px; height:36px; border-radius:6px; background:#1a1a1a; display:flex; align-items:center; justify-content:center; font-size:16px;">🎁</div>
    <div style="min-width:0;">
      <div style="font-size:13px; font-weight:600; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Oferta exclusiva: 100 diamantes gratis</div>
      <div style="font-size:11px; color:#888;">Solo por hoy • Toca para reclamar</div>
    </div>
  </div>
  <a href="#" style="padding:8px 16px; background:#fff; color:#000; border-radius:6px; text-decoration:none; font-size:11px; font-weight:700; white-space:nowrap; flex-shrink:0;">Reclamar</a>
  <button onclick="this.parentElement.style.display='none'" style="background:none; border:none; color:#666; font-size:18px; cursor:pointer; padding:4px; line-height:1; flex-shrink:0;">✕</button>
</div>
`;

// Popunder / interstitial overlay
const INTERSTITIAL = `
<div style="font-family:system-ui; position:fixed; inset:0; background:rgba(0,0,0,0.7); display:flex; align-items:center; justify-content:center; z-index:10000; padding:20px;">
  <div style="background:#fff; border-radius:12px; max-width:360px; width:100%; overflow:hidden; box-shadow:0 20px 60px rgba(0,0,0,0.3);">
    <div style="position:relative;">
      <button onclick="this.closest('.interstitial-wrap').remove()" style="position:absolute; top:12px; right:12px; width:32px; height:32px; border-radius:50%; background:#f5f5f5; border:none; cursor:pointer; font-size:18px; line-height:1; color:#666; display:flex; align-items:center; justify-content:center; z-index:1;">✕</button>
    </div>
    <div style="padding:24px; text-align:center;">
      <div style="font-size:48px; margin-bottom:12px;">🎉</div>
      <h3 style="margin:0 0 8px; font-size:20px; font-weight:700; color:#000;">¡Felicidades!</h3>
      <p style="margin:0 0 20px; font-size:14px; color:#666; line-height:1.5;">Has desbloqueado una recompensa especial por tu actividad.</p>
      <a href="#" style="display:inline-block; padding:14px 32px; background:#000; color:#fff; border-radius:8px; text-decoration:none; font-size:14px; font-weight:600;">Reclamar ahora</a>
    </div>
  </div>
</div>
`;

// Web push permission style
const PUSH_PERMISSION = `
<div style="font-family:system-ui; max-width:340px; background:#fff; border:1px solid #e5e5e5; border-radius:10px; overflow:hidden; box-shadow:0 4px 20px rgba(0,0,0,0.08);">
  <div style="background:#000; color:#fff; padding:16px; text-align:center;">
    <div style="font-size:24px; margin-bottom:8px;">🔔</div>
    <div style="font-size:15px; font-weight:600;">Activar notificaciones</div>
  </div>
  <div style="padding:16px; text-align:center;">
    <p style="margin:0 0 16px; font-size:13px; color:#666; line-height:1.5;">Recibe alertas instantáneas cuando haya nuevas misiones, códigos disponibles y recompensas exclusivas.</p>
    <div style="display:flex; gap:8px; justify-content:center;">
      <button style="flex:1; padding:10px; background:#000; color:#fff; border:none; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;">Permitir</button>
      <button style="flex:1; padding:10px; background:#f5f5f5; color:#333; border:none; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;">Ahora no</button>
    </div>
  </div>
</div>
`;

const STEPS = [
  { title: "Verificación", desc: "Comprobamos que tu cuenta cumple los requisitos." },
  { title: "Identidad", desc: "Confirmamos que eres el titular de la cuenta." },
  { title: "Actividad", desc: "Analizamos tu actividad reciente en la plataforma." },
  { title: "Progreso", desc: "Revisamos tus estadísticas y hitos alcanzados." },
  { title: "Finalizar", desc: "Completas la misión y registras tu recompensa." },
];

export default function TestBannerPage() {
  const [step, setStep] = useState(0);
  const [bannerReady, setBannerReady] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);

  const next = () => {
    if (step < 4) {
      setShowInterstitial(true);
      setTimeout(() => {
        setShowInterstitial(false);
        setStep(step + 1);
      }, 1500);
    }
  };

  const prev = () => {
    if (step > 0) setStep(step - 1);
  };

  return (
    <div className={styles.page}>
      {/* Progress dots */}
      <nav className={styles.progress} aria-label="Pasos">
        {STEPS.map((_, i) => (
          <button
            key={i}
            className={`${styles.dot} ${i === step ? styles.active : ""} ${i < step ? styles.done : ""}`}
            onClick={() => i <= step && setStep(i)}
            disabled={i > step}
            aria-label={`Paso ${i + 1}`}
            aria-current={i === step ? "step" : undefined}
          />
        ))}
      </nav>

      <main className={styles.main}>
        <header className={styles.header}>
          <h1 className={styles.title}>Paso {step + 1}: {STEPS[step].title}</h1>
          <p className={styles.desc}>{STEPS[step].desc}</p>
        </header>

        <section className={styles.card} aria-labelledby="banner-title">
          <h2 id="banner-title" className={styles.sectionTitle}>Formatos de anuncio</h2>
          <p className={styles.sectionDesc}>
            Cada formato se muestra aquí. Haz clic en los que te interesen.
          </p>

          <div className={styles.bannerWrap}>
            {/* Row 1: 3 Scripts principales */}
            <div className={styles.bannerRow}>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>1. Popunder (accountut.com)</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: ACCOUNTUT_POPUNDER }}
                />
                <p className={styles.popunderNote}>👆 Este script abre un Popunder — haz clic en cualquier parte de la página para activarlo</p>
              </div>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>2. Social Bar (bellnewyork.org)</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: SOCIAL_BAR }}
                />
              </div>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>3. Banner iframe (bellnewyork.org)</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: BANNER_IFRAME }}
                />
              </div>
            </div>

            {/* Row 2: Native banner + container */}
            <div className={styles.bannerRow} style={{ justifyContent: "center" }}>
              <div className={styles.bannerBox} style={{ maxWidth: 340 }}>
                <span className={styles.bannerLabel}>4. Native banner (bellnewyork.org/21/...)</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: NATIVE_BANNER }}
                />
              </div>
            </div>
          </div>

          {/* Información irrelevante */}
          <div className={styles.irrelevantSection}>
            <h3 className={styles.irrelevantTitle}>Información del sistema</h3>
            <div className={styles.irrelevantGrid}>
              <div className={styles.irrelevantCard}>
                <h4>📊 Sesión actual</h4>
                <ul>
                  <li>Usuario: usuario_12345</li>
                  <li>Sesión ID: sess_abc123xyz</li>
                  <li>IP: 192.168.x.x (oculta)</li>
                  <li>País: ES (detectado por GeoIP)</li>
                  <li>Navegador: Chrome 120.0 / Mobile</li>
                  <li>Resolución: 390×844 px</li>
                  <li>Zona horaria: UTC+1 (CET)</li>
                  <li>Idioma: es-ES, en-US;q=0.9</li>
                </ul>
              </div>
              <div className={styles.irrelevantCard}>
                <h4>⚙️ Configuración de anuncios</h4>
                <ul>
                  <li>Red principal: bellnewyork.org</li>
                  <li>Red secundaria: accountut.com</li>
                  <li>Formato Popunder: activado</li>
                  <li>Formato Social Bar: activado</li>
                  <li>Formato Native: activado</li>
                  <li>Formato Banner iframe: activado</li>
                  <li>Frecuencia: 1 cada 30 min</li>
                  <li>Límite diario: 20 impresiones</li>
                </ul>
              </div>
              <div className={styles.irrelevantCard}>
                <h4>📈 Estadísticas de la sesión</h4>
                <ul>
                  <li>Páginas vistas: 7</li>
                  <li>Tiempo en página: 2m 34s</li>
                  <li>Banners cargados: 12</li>
                  <li>Popunders activados: 3</li>
                  <li>CTR estimado: 2.4%</li>
                  <li>eCPM: $4.12</li>
                  <li>Fill rate: 87%</li>
                  <li>Errores de carga: 0</li>
                </ul>
              </div>
              <div className={styles.irrelevantCard}>
                <h4>🔧 Debug técnico</h4>
                <pre>{`{
  "timestamp": "2026-12-08T14:32:00.000Z",
  "userAgent": "Mozilla/5.0 (Linux; Android 10)...",
  "referrer": "https://t.me/personsoficial",
  "abTestVariant": "banner_stack_v3",
  "adNetworks": ["bellnewyork", "accountut"],
  "formats": ["popunder", "social_bar", "native", "banner"],
  "consent": { "gdpr": true, "ccpa": true },
  "cookies": { "session": "active", "tracking": "allowed" }
}`}</pre>
              </div>
            </div>
          </div>

          <button
            className={styles.continueBtn}
            onClick={next}
            disabled={step === 4}
          >
            {step === 4 ? "Completado" : "Continuar →"}
          </button>
        </section>

        {/* Floating bar - always visible at bottom */}
        <div 
          className={styles.floatingBar}
          dangerouslySetInnerHTML={{ __html: FLOATING_BAR }}
        />

        <footer className={styles.footer}>
          <p>Paso {step + 1} de 5</p>
        </footer>
      </main>

      {/* Interstitial overlay on step change */}
      {showInterstitial && (
        <div className={styles.interstitialWrap} dangerouslySetInnerHTML={{ __html: INTERSTITIAL }} />
      )}
    </div>
  );
}