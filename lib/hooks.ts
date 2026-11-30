"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { act, getServerWorld, getWorld, subscribe } from "./demo/store";
import { SilaError, getAccount, personOfAccount } from "./demo/logic";
import type { World } from "./model";
import { useToast } from "@/components/providers";

export function useWorld(): World | null {
  return useSyncExternalStore(subscribe, getWorld, getServerWorld);
}

export function useMe() {
  const w = useWorld();
  const accountId = w?.session.accountId ?? null;
  const account = w ? getAccount(w, accountId) : undefined;
  const person = w ? personOfAccount(w, accountId) : undefined;
  return { w, accountId, account, person, ready: w !== null };
}

export function useHref() {
  const locale = useLocale();
  return useCallback((path: string) => `/${locale}${path.startsWith("/") ? path : `/${path}`}`, [locale]);
}

/** Runs a store action; shows a translated toast on success or failure. Returns undefined on error. */
export function useAction() {
  const toast = useToast();
  const te = useTranslations("errors");
  return useCallback(
    <T,>(fn: (w: World, me: string | null) => T, success?: string): T | undefined => {
      try {
        const r = act(fn);
        if (success) toast(success);
        return r;
      } catch (e) {
        const code = e instanceof SilaError ? e.code : "unknown";
        toast(te.has(code) ? te(code) : te("unknown"), "error");
        if (!(e instanceof SilaError)) console.error(e);
        return undefined;
      }
    },
    [toast, te],
  );
}

export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** "3 hours ago" / "in 2 days" with ICU plurals in both languages. */
export function useRelTime() {
  const t = useTranslations("time");
  const now = useNow();
  return useCallback(
    (iso: string) => {
      const diff = Date.parse(iso) - now;
      const abs = Math.abs(diff);
      const m = Math.round(abs / 60000);
      const h = Math.round(abs / 3600000);
      const d = Math.round(abs / 86400000);
      if (diff >= 0) {
        if (m < 60) return t("inMinutes", { n: Math.max(1, m) });
        if (h < 48) return t("inHours", { n: h });
        return t("inDays", { n: d });
      }
      if (m < 1) return t("justNow");
      if (m < 60) return t("minutes", { n: m });
      if (h < 24) return t("hours", { n: h });
      return t("days", { n: d });
    },
    [t, now],
  );
}

export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}
