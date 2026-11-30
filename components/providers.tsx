"use client";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { listenDeepLinks, registerServiceWorker } from "@/lib/platform";
import { tick } from "@/lib/demo/store";

type Toast = { id: number; text: string; tone: "ok" | "error" };
const ToastCtx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

function ToastHost({ toasts }: { toasts: Toast[] }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-xl ${
            t.tone === "error" ? "bg-danger text-white" : "bg-deep text-white dark:bg-surface-2 dark:text-ink"
          }`}
        >
          {t.tone === "error" ? <AlertCircle className="size-5 shrink-0" /> : <CheckCircle2 className="size-5 shrink-0 text-mint" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Providers({ locale, messages, children }: { locale: string; messages: AbstractIntlMessages; children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((x) => x.filter((t) => t.id !== id)), 4200);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = locale;
    html.dir = locale === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem("sila.lang", locale);
    } catch {}
  }, [locale]);

  const router = useRouter();
  useEffect(() => {
    let stop: (() => void) | undefined;
    listenDeepLinks((path) => router.push(path)).then((s) => (stop = s));
    return () => stop?.();
  }, [router]);

  useEffect(() => {
    registerServiceWorker();
    const id = setInterval(tick, 60_000); // simulated pg_cron jobs in demo mode
    return () => clearInterval(id);
  }, []);

  const value = useMemo(() => push, [push]);
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Africa/Cairo">
      <ToastCtx.Provider value={value}>
        {children}
        <ToastHost toasts={toasts} />
      </ToastCtx.Provider>
    </NextIntlClientProvider>
  );
}
