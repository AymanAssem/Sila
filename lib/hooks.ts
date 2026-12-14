"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import * as demoStore from "./demo/store";
import * as remoteStore from "./remote/store";
import { SilaError, getAccount, getRevealedContact, personOfAccount } from "./demo/logic";
import { api } from "./supabase";
import { IS_DEMO } from "./config";
import type { Op } from "./ops";
import type { ContactChannel, World } from "./model";
import { useToast } from "@/components/providers";

const { act } = demoStore;
/** Demo mode reads the browser World; with Supabase configured, the user's real rows. */
const store = IS_DEMO ? demoStore : remoteStore;

/** The active backend's World right now, outside React's render (e.g. just after an operation). */
export function currentWorld(): World | null {
  return store.getWorld();
}

export function useWorld(): World | null {
  return useSyncExternalStore(store.subscribe, store.getWorld, store.getServerWorld);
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

export type OpResult<R> = { ok: true; value: R } | { ok: false };

/**
 * Runs an operation from lib/ops.ts on whichever backend is active and shows a
 * translated toast on success or failure. Resolves to `{ ok, value }`, so an operation
 * that returns nothing still reads as a success.
 * New and migrated screens use this; `useAction` is the demo-only path being retired.
 */
export function useOp() {
  const toast = useToast();
  const te = useTranslations("errors");
  return useCallback(
    async <A extends unknown[], R>(o: Op<A, R>, args: A, success?: string): Promise<OpResult<R>> => {
      try {
        const r = IS_DEMO ? act((d, me) => o.demo(d, me, ...args)) : await o.remote(...args);
        if (!IS_DEMO) await remoteStore.refresh();
        if (success) toast(success);
        return { ok: true, value: r };
      } catch (e) {
        const code = e instanceof SilaError ? e.code : e instanceof Error && "code" in e && typeof e.code === "string" ? e.code : "unknown";
        toast(te.has(code) ? te(code) : te("unknown"), "error");
        if (!(e instanceof SilaError)) console.error(`${o.name} failed`);
        if (!IS_DEMO) void remoteStore.refresh();
        return { ok: false };
      }
    },
    [toast, te],
  );
}

type RevealedContact = { channel: ContactChannel; value: string };

/**
 * The one channel a helper chose to share, while the 24-hour reveal lasts.
 * Demo reads it from the browser World; the real backend asks get_revealed_contact(),
 * because other people's contact rows are never readable directly.
 */
export function useRevealedContact(revealId: string | null): RevealedContact | null {
  const w = useWorld();
  const [remote, setRemote] = useState<{ id: string; contact: RevealedContact | null } | null>(null);
  useEffect(() => {
    if (IS_DEMO || !revealId) return;
    let live = true;
    api
      .getRevealedContact(revealId)
      .then((c) => live && setRemote({ id: revealId, contact: c?.value ? { channel: c.channel as ContactChannel, value: c.value } : null }))
      .catch(() => live && setRemote({ id: revealId, contact: null }));
    return () => {
      live = false;
    };
  }, [revealId]);
  if (!revealId) return null;
  if (IS_DEMO) return w ? getRevealedContact(w, w.session.accountId, revealId) : null;
  return remote?.id === revealId ? remote.contact : null;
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

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}
