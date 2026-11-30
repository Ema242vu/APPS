import type { Metadata } from "next";
import { getRouletteAlphaLink } from "@/lib/alpha-config";
import RouletteWheel from "@/components/RouletteWheel";

export const metadata: Metadata = {
  title: "Ruleta de premios | PERSONS-COMUNITY",
  description: "Gira la ruleta y gana Robux y diamantes.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function RuletaPage() {
  return <RouletteWheel alphaLink={getRouletteAlphaLink()} />;
}
