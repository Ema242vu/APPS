import type { Metadata } from "next";
import { getAlphaLink } from "@/lib/alpha-config";
import CodeGenerator from "@/components/CodeGenerator";

export const metadata: Metadata = {
  title: "Generador de códigos | PERSONS-COMUNITY",
  description: "Genera tu código alpha y suma puntos a tu ranking de descargas.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function CodigosPage() {
  return <CodeGenerator alphaLink={getAlphaLink()} />;
}
