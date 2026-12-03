import type { Metadata } from "next";
import CodeGenerator from "@/components/CodeGenerator";

export const metadata: Metadata = {
  title: "Generador de códigos | PERSONS-COMUNITY",
  description: "Genera tu código alpha y suma puntos a tu ranking de descargas.",
  robots: { index: false, follow: false },
};

/* Página estática: sólo pinta el componente de cliente, que pide el
   código a la API. Así Cloudflare no gasta CPU renderizándola en el
   Worker en cada visita (causa del error 1102 en el plan gratuito). */

export default function CodigosPage() {
  return <CodeGenerator />;
}
