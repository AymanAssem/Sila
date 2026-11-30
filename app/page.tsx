"use client";
import { useEffect } from "react";
import { BASE_PATH } from "@/lib/config";

/** `/` → saved or device language (default Arabic). */
export default function RootRedirect() {
  useEffect(() => {
    let lang = "ar";
    try {
      const saved = localStorage.getItem("sila.lang");
      if (saved === "ar" || saved === "en") lang = saved;
      else if (!navigator.language.toLowerCase().startsWith("ar") && navigator.language.toLowerCase().startsWith("en")) lang = "en";
    } catch {}
    window.location.replace(`${BASE_PATH}/${lang}/`);
  }, []);
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas text-ink">
      <noscript>
        <a href={`${BASE_PATH}/ar/`}>العربية</a> · <a href={`${BASE_PATH}/en/`}>English</a>
      </noscript>
      <p className="animate-pulse text-lg font-bold">SILA | صِلَة</p>
    </main>
  );
}
