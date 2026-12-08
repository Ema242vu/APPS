"use client";

import { useState, useEffect } from "react";
import styles from "./test-banner.module.css";

const BANNER_SCRIPT = `
<script>
  atOptions = {
    'key' : '9c418f5f528430201ed07204e5c895aa',
    'format' : 'iframe',
    'height' : 250,
    'width' : 300,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bellnewyork.org/22/9c418f5f528430201ed07204e5c895aa"></script>
`;

const BANNER_SCRIPT_2 = `
<script data-cfasync="false" src="https://bellnewyork.org/14/cfed6f54b73385057c4c709b0d06da79"></script>
`;

const BANNER_SCRIPT_3 = `
<script data-cfasync="false" src="https://accountut.com/1/6f424e243e70e85a854660600becd8f3"></script>
`;

const GIF_BANNER = `
<a href="https://www.adsterra.com/" target="_blank" rel="nofollow noopener">
  <img 
    src="https://landings-cdn.adsterratech.com/referralBanners/gif/250x250_adsterra_reff.gif" 
    alt="banner" 
    width="250" 
    height="250"
    style="display:block; border:none;"
  />
</a>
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
            {/* Row 1: Main scripts */}
            <div className={styles.bannerRow}>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>1. Script bellnewyork principal (iframe)</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: BANNER_SCRIPT }}
                />
              </div>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>2. Script bellnewyork /14/...</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: BANNER_SCRIPT_2 }}
                />
              </div>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>3. Script accountut.com</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: BANNER_SCRIPT_3 }}
                />
              </div>
            </div>

            {/* Row 2: GIF */}
            <div className={styles.bannerRow} style={{ justifyContent: "center" }}>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>4. GIF clicable (Adsterra)</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: GIF_BANNER }}
                />
              </div>
            </div>

            {/* Row 3: Push notification + Native */}
            <div className={styles.bannerRow}>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>5. Push notification</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: PUSH_AD }}
                />
              </div>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>6. Native in-feed</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: NATIVE_AD }}
                />
              </div>
            </div>

            {/* Row 4: Push permission */}
            <div className={styles.bannerRow} style={{ justifyContent: "center" }}>
              <div className={styles.bannerBox} style={{ maxWidth: 340 }}>
                <span className={styles.bannerLabel}>7. Permiso notificaciones web</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: PUSH_PERMISSION }}
                />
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