import type { Metadata } from "next";
import RouletteWheel from "@/components/RouletteWheel";

export const metadata: Metadata = {
  title: "Ruleta de premios | PERSONS-COMUNITY",
  description: "Gira la ruleta y gana Robux y diamantes.",
  robots: { index: false, follow: false },
};

/* Página estática: el componente de cliente es quien habla con la
   API de la ruleta. Evita renderizarla en el Worker en cada visita
   (error 1102 por límite de CPU en Cloudflare). */

export default function RuletaPage() {
  return <RouletteWheel />;
}
