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

  const next = () => {
    if (step < 4) setStep(step + 1);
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
          <h2 id="banner-title" className={styles.sectionTitle}>Banner requerido</h2>
          <p className={styles.sectionDesc}>
            Debes visualizar el banner para continuar. Haz clic si te interesa.
          </p>

          <div className={styles.bannerWrap}>
            <div className={styles.bannerRow}>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>Script bellnewyork</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: BANNER_SCRIPT }}
                />
              </div>
              <div className={styles.bannerBox}>
                <span className={styles.bannerLabel}>GIF clicable</span>
                <div 
                  className={styles.bannerIframe}
                  dangerouslySetInnerHTML={{ __html: GIF_BANNER }}
                />
              </div>
            </div>
          </div>

          <button
            className={styles.continueBtn}
            onClick={next}
            disabled={step === 4}
          >
            {step === 4 ? "Completado" : "Continuar"}
          </button>
        </section>

        <footer className={styles.footer}>
          <p>Paso {step + 1} de 5</p>
        </footer>
      </main>
    </div>
  );
}