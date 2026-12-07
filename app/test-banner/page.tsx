"use client";

import { useState, useEffect } from "react";
import styles from "./test-banner.module.css";

const BANNER_1 = `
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

const BANNER_2 = `
<script data-cfasync="false" src="https://bellnewyork.org/14/cfed6f54b73385057c4c709b0d06da79"></script>
`;

const BANNER_COMBINED = BANNER_1 + BANNER_2;

const IRRELEVANT_CONTENT = `
  <div class="irrelevant-block">
    <h4>📋 Información importante del paso</h4>
    <p>Antes de continuar, por favor lea detenidamente los siguientes términos y condiciones que afectan su experiencia de usuario:</p>
    <ul>
      <li>Al hacer clic en "Continuar", acepta que sus datos de navegación puedan ser procesados por terceros con fines analíticos y publicitarios.</li>
      <li>Este paso incluye contenido patrocinado que ayuda a mantener el servicio gratuito para todos los usuarios.</li>
      <li>La visualización de anuncios es obligatoria para desbloquear la siguiente misión.</li>
      <li>Su dirección IP, tipo de dispositivo y zona horaria se registran automáticamente.</li>
      <li>Los datos se conservan por un período de 13 meses según la normativa vigente.</li>
    </ul>
    <p><strong>Nota:</strong> Si no está de acuerdo con estos términos, no podrá avanzar en la racha diaria.</p>
  </div>

  <div class="irrelevant-block">
    <h4>🔧 Detalles técnicos del sistema</h4>
    <pre style="font-size: 11px; background: #1a1a2e; padding: 12px; border-radius: 8px; overflow-x: auto;">
{ "step": 1, "timestamp": "2026-12-07T14:32:00.000Z", "userAgent": "Mozilla/5.0...", "screenResolution": "1920x1080", "timezone": "UTC-5", "sessionId": "sess_abc123xyz", "abTestVariant": "banner_v2", "adNetwork": "bellnewyork", "format": "iframe", "dimensions": "300x250", "fillRate": 0.87, "eCPM": 4.23, "viewability": 0.68 }
    </pre>
    <p>El sistema verifica automáticamente la compatibilidad de su navegador con los formatos de anuncio actuales.</p>
  </div>

  <div class="irrelevant-block">
    <h4>📊 Estadísticas de su progreso</h4>
    <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
      <tr style="background: rgba(255,255,255,0.05);"><td style="padding: 8px; border: 1px solid #333;">Misiones completadas hoy</td><td style="padding: 8px; border: 1px solid #333; text-align: right;">0 / 5</td></tr>
      <tr><td style="padding: 8px; border: 1px solid #333;">Racha de 7 días</td><td style="padding: 8px; border: 1px solid #333; text-align: right;">Día 1</td></tr>
      <tr style="background: rgba(255,255,255,0.05);"><td style="padding: 8px; border: 1px solid #333;">Racha diaria consecutiva</td><td style="padding: 8px; border: 1px solid #333; text-align: right;">0 días</td></tr>
      <tr><td style="padding: 8px; border: 1px solid #333;">Puntos de misión acumulados</td><td style="padding: 8px; border: 1px solid #333; text-align: right;">0</td></tr>
      <tr style="background: rgba(255,255,255,0.05);"><td style="padding: 8px; border: 1px solid #333;">Anuncios visualizados esta sesión</td><td style="padding: 8px; border: 1px solid #333; text-align: right;">0</td></tr>
      <tr><td style="padding: 8px; border: 1px solid #333;">Tiempo medio por misión</td><td style="padding: 8px; border: 1px solid #333; text-align: right;">—</td></tr>
    </table>
  </div>

  <div class="irrelevant-block">
    <h4>⚠️ Avisos legales y de privacidad</h4>
    <p style="font-size: 11px; line-height: 1.6; color: #888;">
      Al interactuar con este banner, usted consiente el tratamiento de sus datos personales de conformidad con el Reglamento General de Protección de Datos (RGPD) y la Ley de Privacidad del Consumidor de California (CCPA). Los datos recopilados incluyen, pero no se limitan a: identificadores en línea, datos de geolocalización aproximada, información del dispositivo, historial de navegación y preferencias inferidas. Estos datos pueden ser compartidos con socios publicitarios, redes de intercambio de ofertas en tiempo real (RTB), plataformas de gestión de datos (DMP) y proveedores de atribución. Usted tiene derecho a acceder, rectificar, suprimir, limitar u oponerse al tratamiento de sus datos, así como a la portabilidad de los mismos. Para ejercer sus derechos, contacte a nuestro Delegado de Protección de Datos en dpo@ejemplo.com. La base legal para el tratamiento es el consentimiento (art. 6.1.a RGPD) e interés legítimo (art. 6.1.f RGPD). Los datos se conservarán mientras dure la finalidad del tratamiento o hasta que retire su consentimiento. Puede retirar su consentimiento en cualquier momento mediante la configuración de su navegador o nuestro panel de preferencias de privacidad.
    </p>
  </div>

  <div class="irrelevant-block">
    <h4>🎯 Preguntas frecuentes (FAQ)</h4>
    <details style="margin-bottom: 8px;">
      <summary style="cursor: pointer; font-weight: 600;">¿Por qué veo este anuncio?</summary>
      <p style="font-size: 12px; color: #aaa; margin-top: 4px;">Los anuncios financian el desarrollo y mantenimiento de la plataforma, permitiendo que las misiones y recompensas sean gratuitas.</p>
    </details>
    <details style="margin-bottom: 8px;">
      <summary style="cursor: pointer; font-weight: 600;">¿Puedo saltarme el anuncio?</summary>
      <p style="font-size: 12px; color: #aaa; margin-top: 4px;">No, la visualización completa es requerida para validar el paso de la misión. El sistema detecta si el iframe se carga correctamente.</p>
    </details>
    <details style="margin-bottom: 8px;">
      <summary style="cursor: pointer; font-weight: 600;">¿Qué pasa si bloqueo los anuncios?</summary>
      <p style="font-size: 12px; color: #aaa; margin-top: 4px;">Si usa un bloqueador de anuncios, es posible que la misión no se registre como completada. Le recomendamos desactivarlo para este sitio.</p>
    </details>
    <details style="margin-bottom: 8px;">
      <summary style="cursor: pointer; font-weight: 600;">¿Mis datos están seguros?</summary>
      <p style="font-size: 12px; color: #aaa; margin-top: 4px;">Sí, todos los datos se transmiten cifrados mediante TLS 1.3 y se almacenan en servidores certificados ISO 27001.</p>
    </details>
  </div>
`;

const STEP_TITLES = [
  "Paso 1: Verificación inicial",
  "Paso 2: Confirmación de identidad",
  "Paso 3: Validación de actividad",
  "Paso 4: Revisión de progreso",
  "Paso 5: Finalización y recompensa",
];

const STEP_DESCRIPTIONS = [
  "En este primer paso, el sistema verifica que su cuenta cumple con los requisitos mínimos para participar en la racha diaria. Se comprobará su antigüedad, historial de misiones previas y estado de la cuenta.",
  "Aquí confirmamos que usted es el titular legítimo de la cuenta. Se le pedirá que resuelva un captcha sencillo y verifique su correo electrónico si no lo ha hecho recientemente.",
  "El sistema analiza su actividad reciente para determinar su elegibilidad. Se revisan: tiempo en la app, misiones completadas, anuncios visualizados y códigos canjeados.",
  "Se presenta un resumen de su progreso actual y los hitos alcanzados. Puede revisar sus estadísticas detalladas antes de proceder al paso final.",
  "¡Felicidades! Ha completado todos los pasos requeridos. Su recompensa queda registrada y será entregada según el método seleccionado (Robux o Diamantes).",
];

export default function TestBannerPage() {
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [bannerLoaded, setBannerLoaded] = useState<Record<number, boolean>>({});

  const handleBannerLoad = (step: number) => {
    setBannerLoaded(prev => ({ ...prev, [step]: true }));
  };

  const handleNext = () => {
    setCompletedSteps(prev => new Set([...prev, currentStep]));
    if (currentStep < 4) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const isStepCompleted = (step: number) => completedSteps.has(step);
  const isStepActive = (step: number) => step === currentStep;
  const isStepLocked = (step: number) => step > currentStep && !completedSteps.has(step);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1>🧪 Test: Banner en 5 pasos con contenido irrelevante</h1>
        <p>Simulación de flujo de misión con banner publicitario + mucho relleno en cada paso</p>
      </header>

      {/* Progress indicator */}
      <nav className={styles.progressNav} aria-label="Progreso de pasos">
        {STEP_TITLES.map((_, index) => (
          <button
            key={index}
            className={`${styles.stepIndicator} ${
              isStepCompleted(index) ? styles.completed : ""
            } ${isStepActive(index) ? styles.active : ""} ${isStepLocked(index) ? styles.locked : ""}`}
            onClick={() => !isStepLocked(index) && setCurrentStep(index)}
            disabled={isStepLocked(index)}
            aria-current={isStepActive(index) ? "step" : undefined}
          >
            <span className={styles.stepNumber}>{index + 1}</span>
            <span className={styles.stepLabel}>{index + 1}</span>
          </button>
        ))}
      </nav>

      {/* Current step content */}
      <main className={styles.main}>
        <section className={styles.stepCard} aria-labelledby="step-title">
          <h2 id="step-title" className={styles.stepTitle}>
            {STEP_TITLES[currentStep]}
          </h2>
          <p className={styles.stepDescription}>{STEP_DESCRIPTIONS[currentStep]}</p>

          {/* MÚLTIPLES BANNERS EN EL PASO */}
          <div className={styles.bannerSection}>
            <h3 className={styles.bannerSectionTitle}>📢 Banners requeridos para continuar</h3>
            
            {/* Banner 1 - El principal con iframe */}
            <div className={styles.bannerWrapper}>
              <div className={styles.bannerLabel}>Banner 1: Formato iframe 300x250 (principal)</div>
              <div 
                className={styles.bannerIframe}
                dangerouslySetInnerHTML={{ __html: BANNER_1 }}
              />
            </div>

            {/* Banner 2 - El segundo script */}
            <div className={styles.bannerWrapper}>
              <div className={styles.bannerLabel}>Banner 2: Script adicional (cfasync=false)</div>
              <div 
                className={styles.bannerIframe}
                dangerouslySetInnerHTML={{ __html: BANNER_2 }}
              />
            </div>

            {/* Banner combinado - ambos juntos */}
            <div className={styles.bannerWrapper}>
              <div className={styles.bannerLabel}>Banner 3: Ambos scripts combinados</div>
              <div 
                className={styles.bannerIframe}
                dangerouslySetInnerHTML={{ __html: BANNER_COMBINED }}
              />
            </div>

            {/* Estado de carga simulado */}
            <div className={styles.bannerControls}>
              {bannerLoaded[currentStep] ? (
                <div className={styles.bannerLoaded}>✅ Todos los banners simulados como cargados</div>
              ) : (
                <button 
                  className={styles.simulateLoadBtn}
                  onClick={() => handleBannerLoad(currentStep)}
                >
                  🔄 Simular carga de TODOS los banners (click cuando aparezcan)
                </button>
              )}
            </div>
          </div>

          {/* CONTENIDO IRRELEVANTE MASIVO CON BANNERS ENTRE MEDIO */}
          <div className={styles.irrelevantContent}>
            {/* Bloque 1 */}
            <div className={styles.irrelevantBlock}>
              <h4>📋 Información importante del paso</h4>
              <p>Antes de continuar, por favor lea detenidamente los siguientes términos y condiciones que afectan su experiencia de usuario:</p>
              <ul>
                <li>Al hacer clic en "Continuar", acepta que sus datos de navegación puedan ser procesados por terceros con fines analíticos y publicitarios.</li>
                <li>Este paso incluye contenido patrocinado que ayuda a mantener el servicio gratuito para todos los usuarios.</li>
                <li>La visualización de anuncios es obligatoria para desbloquear la siguiente misión.</li>
                <li>Su dirección IP, tipo de dispositivo y zona horaria se registran automáticamente.</li>
                <li>Los datos se conservan por un período de 13 meses según la normativa vigente.</li>
              </ul>
              <p><strong>Nota:</strong> Si no está de acuerdo con estos términos, no podrá avanzar en la racha diaria.</p>
            </div>

            {/* BANNER ENTRE BLOQUES 1 Y 2 */}
            <div className={styles.inlineBanner}>
              <span className={styles.inlineBannerLabel}>📢 Banner inline entre contenido</span>
              <div dangerouslySetInnerHTML={{ __html: BANNER_2 }} />
            </div>

            {/* Bloque 2 */}
            <div className={styles.irrelevantBlock}>
              <h4>🔧 Detalles técnicos del sistema</h4>
              <pre className={styles.techPre}>
{`{ "step": 1, "timestamp": "2026-12-07T14:32:00.000Z", "userAgent": "Mozilla/5.0...", "screenResolution": "1920x1080", "timezone": "UTC-5", "sessionId": "sess_abc123xyz", "abTestVariant": "banner_v2", "adNetwork": "bellnewyork", "format": "iframe", "dimensions": "300x250", "fillRate": 0.87, "eCPM": 4.23, "viewability": 0.68 }`}
              </pre>
              <p>El sistema verifica automáticamente la compatibilidad de su navegador con los formatos de anuncio actuales.</p>
            </div>

            {/* BANNER ENTRE BLOQUES 2 Y 3 */}
            <div className={styles.inlineBanner}>
              <span className={styles.inlineBannerLabel}>📢 Banner inline - formato iframe</span>
              <div dangerouslySetInnerHTML={{ __html: BANNER_1 }} />
            </div>

            {/* Bloque 3 */}
            <div className={styles.irrelevantBlock}>
              <h4>📊 Estadísticas de su progreso</h4>
              <table className={styles.statsTable}>
                <tr><td>Misiones completadas hoy</td><td>0 / 5</td></tr>
                <tr><td>Racha de 7 días</td><td>Día 1</td></tr>
                <tr><td>Racha diaria consecutiva</td><td>0 días</td></tr>
                <tr><td>Puntos de misión acumulados</td><td>0</td></tr>
                <tr><td>Anuncios visualizados esta sesión</td><td>0</td></tr>
                <tr><td>Tiempo medio por misión</td><td>—</td></tr>
              </table>
            </div>

            {/* BANNER ENTRE BLOQUES 3 Y 4 */}
            <div className={styles.inlineBanner}>
              <span className={styles.inlineBannerLabel}>📢 Banner inline - script adicional</span>
              <div dangerouslySetInnerHTML={{ __html: BANNER_2 }} />
            </div>

            {/* Bloque 4 */}
            <div className={styles.irrelevantBlock}>
              <h4>⚠️ Avisos legales y de privacidad</h4>
              <p className={styles.legalText}>
                Al interactuar con este banner, usted consiente el tratamiento de sus datos personales de conformidad con el Reglamento General de Protección de Datos (RGPD) y la Ley de Privacidad del Consumidor de California (CCPA). Los datos recopilados incluyen, pero no se limitan a: identificadores en línea, datos de geolocalización aproximada, información del dispositivo, historial de navegación y preferencias inferidas. Estos datos pueden ser compartidos con socios publicitarios, redes de intercambio de ofertas en tiempo real (RTB), plataformas de gestión de datos (DMP) y proveedores de atribución. Usted tiene derecho a acceder, rectificar, suprimir, limitar u oponerse al tratamiento de sus datos, así como a la portabilidad de los mismos. Para ejercer sus derechos, contacte a nuestro Delegado de Protección de Datos en dpo@ejemplo.com. La base legal para el tratamiento es el consentimiento (art. 6.1.a RGPD) e interés legítimo (art. 6.1.f RGPD). Los datos se conservarán mientras dure la finalidad del tratamiento o hasta que retire su consentimiento. Puede retirar su consentimiento en cualquier momento mediante la configuración de su navegador o nuestro panel de preferencias de privacidad.
              </p>
            </div>

            {/* BANNER ENTRE BLOQUES 4 Y 5 */}
            <div className={styles.inlineBanner}>
              <span className={styles.inlineBannerLabel}>📢 Banner inline - combinado</span>
              <div dangerouslySetInnerHTML={{ __html: BANNER_COMBINED }} />
            </div>

            {/* Bloque 5 */}
            <div className={styles.irrelevantBlock}>
              <h4>🎯 Preguntas frecuentes (FAQ)</h4>
              <details className={styles.faqDetail}>
                <summary className={styles.faqSummary}>¿Por qué veo este anuncio?</summary>
                <p className={styles.faqAnswer}>Los anuncios financian el desarrollo y mantenimiento de la plataforma, permitiendo que las misiones y recompensas sean gratuitas.</p>
              </details>
              <details className={styles.faqDetail}>
                <summary className={styles.faqSummary}>¿Puedo saltarme el anuncio?</summary>
                <p className={styles.faqAnswer}>No, la visualización completa es requerida para validar el paso de la misión. El sistema detecta si el iframe se carga correctamente.</p>
              </details>
              <details className={styles.faqDetail}>
                <summary className={styles.faqSummary}>¿Qué pasa si bloqueo los anuncios?</summary>
                <p className={styles.faqAnswer}>Si usa un bloqueador de anuncios, es posible que la misión no se registre como completada. Le recomendamos desactivarlo para este sitio.</p>
              </details>
              <details className={styles.faqDetail}>
                <summary className={styles.faqSummary}>¿Mis datos están seguros?</summary>
                <p className={styles.faqAnswer}>Sí, todos los datos se transmiten cifrados mediante TLS 1.3 y se almacenan en servidores certificados ISO 27001.</p>
              </details>
            </div>
          </div>

          {/* Navigation buttons */}
          <div className={styles.stepActions}>
            {currentStep > 0 && (
              <button onClick={handlePrev} className={styles.btnSecondary}>
                ← Anterior
              </button>
            )}
            {currentStep < 4 ? (
              <button 
                onClick={handleNext} 
                className={styles.btnPrimary}
                disabled={!bannerLoaded[currentStep]}
              >
                {bannerLoaded[currentStep] ? "Continuar →" : "Esperando banner..."}
              </button>
            ) : (
              <button className={styles.btnSuccess} disabled>
                ✅ ¡Misión completada! Recompensa registrada
              </button>
            )}
          </div>
        </section>

        {/* Compact progress indicator at bottom */}
        <div className={styles.bottomProgress}>
          <h4>📋 Progreso de los 5 pasos</h4>
          <div className={styles.bottomStepList}>
            {STEP_TITLES.map((title, index) => (
              <div key={index} className={`${styles.bottomStepItem} ${
                isStepCompleted(index) ? styles.bottomCompleted : ""
              } ${isStepActive(index) ? styles.bottomActive : ""} ${isStepLocked(index) ? styles.bottomLocked : ""}`}>
                <span className={styles.bottomStepNum}>{index + 1}</span>
                <span className={styles.bottomStepTitle}>{title.split(": ")[1]}</span>
                <span className={styles.bottomStepStatus}>
                  {isStepCompleted(index) ? "✅" : isStepActive(index) ? "👉 ACTIVO" : isStepLocked(index) ? "🔒 BLOQUEADO" : "⏳ PENDIENTE"}
                </span>
              </div>
            ))}
          </div>
          <div className={styles.bottomInfoBox}>
            <h4>ℹ️ Para probar:</h4>
            <ul className={styles.infoList}>
              <li>El banner tarda ~2-5s en cargar (simulado con botón)</li>
              <li>Botón "Continuar" se habilita tras simular carga</li>
              <li>Cada paso tiene MÚLTIPLES banners + mucho relleno</li>
              <li>Scroll vertical para ver todo el contenido irrelevante</li>
              <li>5 pasos idénticos en estructura, distinto texto</li>
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}