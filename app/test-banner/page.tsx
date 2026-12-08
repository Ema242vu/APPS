"use client";

import { useState, useEffect } from "react";
import styles from "./test-banner.module.css";

const ACCOUNTUT_POPUNDER = `<script data-cfasync="false" src="https://accountut.com/1/33ab1aec6ca6e01e7532fafba5246031"></script>`;
const SOCIAL_BAR = `<script data-cfasync="false" src="https://bellnewyork.org/14/5aac1f4975e7f31aaab5da82c9fbaee7"></script>`;
const NATIVE_BANNER = `<script async fetchpriority="high" data-cfasync="false" src="https://bellnewyork.org/21/b5b553459dec98aa8155f9908f7b15f5"></script><div id="container-b5b553459dec98aa8155f9908f7b15f5" style="min-height:250px;width:100%;max-width:300px;margin:0 auto;border:1px dashed #ccc;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#999;font-size:12px;background:#fafafa;">Native banner container</div>`;
const BANNER_IFRAME = `<script>atOptions={'key':'d2e1c53baf08ad8dd08c4d79944f6638','format':'iframe','height':250,'width':300,'params':{}};</script><script data-cfasync="false" src="https://bellnewyork.org/22/d2e1c53baf08ad8dd08c4d79944f6638"></script>`;
const ScriptPlaceholder = ({ label }: { label: string }) => (
  <div style={{ width: "100%", height: 250, border: "1px dashed #ccc", borderRadius: 8, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#fafafa", color: "#666", fontFamily: "system-ui", padding: 16, textAlign: "center" }}>
    <div style={{ fontSize: 24, marginBottom: 8 }}>📜</div>
    <div style={{ fontWeight: 600, marginBottom: 4 }}>{label}</div>
    <div style={{ fontSize: 11, color: "#999" }}>Script cargando...</div>
    <div style={{ fontSize: 10, color: "#ccc", marginTop: 8, fontFamily: "monospace" }}>(script tag inyectado arriba)</div>
  </div>
);
const FLOATING_BAR = `<div style="font-family:system-ui;position:fixed;bottom:0;left:0;right:0;max-width:480px;margin:0 auto;background:#000;border-top:1px solid #333;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 -4px 20px rgba(0,0,0,0.15);z-index:9999;"><div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;"><div style="width:36px;height:36px;border-radius:6px;background:#1a1a1a;display:flex;align-items:center;justify-content:center;font-size:16px;">🎁</div><div style="min-width:0;"><div style="font-size:13px;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Oferta exclusiva: 100 diamantes gratis</div><div style="font-size:11px;color:#888;">Solo por hoy • Toca para reclamar</div></div></div><a href="#" style="padding:8px 16px;background:#fff;color:#000;border-radius:6px;text-decoration:none;font-size:11px;font-weight:700;white-space:nowrap;flex-shrink:0;">Reclamar</a><button onclick="this.parentElement.style.display='none'" style="background:none;border:none;color:#666;font-size:18px;cursor:pointer;padding:4px;line-height:1;flex-shrink:0;">✕</button></div>`;
const INTERSTITIAL = `<div style="font-family:system-ui;position:fixed;inset:0;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:10000;padding:20px;"><div style="background:#fff;border-radius:12px;max-width:360px;width:100%;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.3);"><div style="position:relative;"><button onclick="this.closest('.interstitial-wrap').remove()" style="position:absolute;top:12px;right:12px;width:32px;height:32px;border-radius:50%;background:#f5f5f5;border:none;cursor:pointer;font-size:18px;line-height:1;color:#666;display:flex;align-items:center;justify-content:center;z-index:1;">✕</button></div><div style="padding:24px;text-align:center;"><div style="font-size:48px;margin-bottom:12px;">🎉</div><h3 style="margin:0 0 8px;font-size:20px;font-weight:700;color:#000;">¡Felicidades!</h3><p style="margin:0 0 20px;font-size:14px;color:#666;line-height:1.5;">Has desbloqueado una recompensa especial por tu actividad.</p><a href="#" style="display:inline-block;padding:14px 32px;background:#000;color:#fff;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">Reclamar ahora</a></div></div></div>`;
const STEPS = [{title:"Verificación",desc:"Comprobamos que tu cuenta cumple los requisitos."},{title:"Identidad",desc:"Confirmamos que eres el titular de la cuenta."},{title:"Actividad",desc:"Analizamos tu actividad reciente en la plataforma."},{title:"Progreso",desc:"Revisamos tus estadísticas y hitos alcanzados."},{title:"Finalizar",desc:"Completas la misión y registras tu recompensa."}];

export default function TestBannerPage() {
  const [step, setStep] = useState(0);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [clickedBanner, setClickedBanner] = useState<number | null>(null);

  const handleBannerClick = (bannerIndex: number) => setClickedBanner(bannerIndex);

  const next = () => {
    if (clickedBanner === null) {
      alert("⚠️ Debes hacer clic en al menos UN banner antes de continuar");
      return;
    }
    if (step < 4) {
      setShowInterstitial(true);
      setTimeout(() => {
        setShowInterstitial(false);
        setStep(step + 1);
        setClickedBanner(null);
      }, 1500);
    }
  };

  const renderBannerBox = (index: number, label: string, html: string, showPlaceholder = false) => (
    <div key={index} className={styles.bannerBox}>
      <span className={styles.bannerLabel}>{label}</span>
      <div className={styles.bannerIframe} onClick={() => handleBannerClick(index)} style={{ cursor: "pointer" }}>
        {showPlaceholder && <ScriptPlaceholder label={label} />}
        <div dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      {index === 0 && (
        <p className={styles.popunderNote}>👆 Haz clic en este banner (Popunder) para activarlo y poder continuar</p>
      )}
      {clickedBanner === index && (
        <p className={styles.clickedNote}>✅ Banner clicado - puedes continuar</p>
      )}
    </div>
  );

  return (
    <div className={styles.page}>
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
            <strong>Debes hacer clic en al menos un banner</strong> para activar el botón continuar.
          </p>

          <div className={styles.bannerWrap}>
            <div className={styles.bannerRow}>
              {renderBannerBox(0, "1. Popunder (accountut.com)", ACCOUNTUT_POPUNDER, true)}
              {renderBannerBox(1, "2. Social Bar (bellnewyork.org)", SOCIAL_BAR, true)}
              {renderBannerBox(2, "3. Banner iframe (bellnewyork.org)", BANNER_IFRAME, true)}
            </div>
            <div className={styles.bannerRow} style={{ justifyContent: "center" }}>
              {renderBannerBox(3, "4. Native banner (bellnewyork.org/21/...)", NATIVE_BANNER)}
            </div>
          </div>

          <div className={styles.irrelevantSection}>
            <h3 className={styles.irrelevantTitle}>Dato curioso aleatorio</h3>
            <div className={styles.irrelevantGrid}>
              <div className={styles.irrelevantCard}><h4>🐙 Pulpos tienen 3 corazones</h4><p>Dos bombean sangre a las branquias y uno al resto del cuerpo. Cuando nadan, el corazón principal se detiene, por eso prefieren gatear.</p></div>
              <div className={styles.irrelevantCard}><h4>🍌 Los plátanos son bayas</h4><p>Botánicamente, un plátano es una baya. Las fresas NO son bayas. Las aguacates y sandías SÍ son bayas.</p></div>
              <div className={styles.irrelevantCard}><h4>🌕 La luna huele a pólvora</h4><p>Los astronautas del Apolo describieron el olor del polvo lunar como "pólvora gastada" o "ceniza húmeda".</p></div>
              <div className={styles.irrelevantCard}><h4>🐝 Las abejas reconocen caras</h4><p>Pueden entrenarse para distinguir rostros humanos usando el mismo procesamiento visual que nosotros (configural processing).</p></div>
            </div>
            <div className={styles.irrelevantGrid} style={{ marginTop: 16 }}>
              <div className={styles.irrelevantCard}><h4>🍫 El chocolate fue moneda</h4><p>Los aztecas usaban granos de cacao como moneda. 100 granos = 1 esclavo; 10 granos = 1 conejo.</p></div>
              <div className={styles.irrelevantCard}><h4>🦒 Jirafas solo duermen 30 min/día</h4><p>En siestas de 5 minutos. Duermen de pie para escapar rápido de depredadores.</p></div>
              <div className={styles.irrelevantCard}><h4>☁️ Una nube pesa ~500 toneladas</h4><p>Una nube cúmulo típica contiene ~500,000 kg de agua. Flota porque el aire debajo es más denso.</p></div>
              <div className={styles.irrelevantCard}><h4>🐧 Pingüinos proponen con piedras</h4><p>Los machos buscan la piedra más lisa y bonita para regalársela a la hembra. Si ella acepta, forman pareja.</p></div>
            </div>
          </div>

          <button className={styles.continueBtn} onClick={next} disabled={clickedBanner === null || step === 4}>
            {clickedBanner === null ? "⚠️ Clica un banner primero" : step === 4 ? "Completado" : "Continuar →"}
          </button>
        </section>

        <div className={styles.floatingBar} dangerouslySetInnerHTML={{ __html: FLOATING_BAR }} />
        <footer className={styles.footer}><p>Paso {step + 1} de 5</p></footer>
      </main>

      {showInterstitial && <div className={styles.interstitialWrap} dangerouslySetInnerHTML={{ __html: INTERSTITIAL }} />}
    </div>
  );
}
