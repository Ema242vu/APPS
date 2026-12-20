"use client";

import { useEffect } from "react";

/**
 * Aplica el tema guardado en localStorage a TODAS las páginas.
 * Sin esto, páginas hechas como Server Components (terminos, tutorial,
 * blog, 404...) se quedaban siempre en dark aunque estuviera en light.
 */
export default function ThemeSync() {
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("theme");
      const theme = saved === "light" ? "light" : "dark";
      if (saved !== theme) localStorage.setItem("theme", theme);
      document.documentElement.setAttribute("data-theme", theme);
    }
  }, []);

  return null;
}
