/**
 * One interface, two implementations (plan §8). Native plugins are loaded lazily
 * so the web bundle doesn't pay for them.
 */
import { Capacitor } from "@capacitor/core";
import { BASE_PATH } from "./config";

export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export const storage = {
  get(key: string): string | null {
    try {
      return typeof window === "undefined" ? null : window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* private mode / blocked storage: the app still works for this session */
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

/** Returns "shared" | "copied" | "failed". */
export async function share(text: string, url?: string): Promise<"shared" | "copied" | "failed"> {
  if (isNative()) {
    try {
      const { Share } = await import("@capacitor/share");
      await Share.share({ text, url, dialogTitle: "Sila" });
      return "shared";
    } catch {
      return "failed";
    }
  }
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ text, url });
      return "shared";
    }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return "failed";
  }
  return copyText(url ? `${text}` : text);
}

export async function copyText(text: string): Promise<"copied" | "failed"> {
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

export function openExternal(url: string) {
  if (isNative()) {
    window.open(url, "_system");
    return;
  }
  if (url.startsWith("http")) window.open(url, "_blank", "noopener,noreferrer");
  else window.location.href = url;
}

/** Hand-off links (plan §7). Egyptian numbers: +20… */
export function telLink(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
export function whatsappLink(phone: string, text?: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
export function smsLink(text: string, phone = "") {
  return `sms:${phone}?&body=${encodeURIComponent(text)}`;
}
export function mailtoLink(email: string) {
  return `mailto:${email}`;
}

type BarcodeDetectorLike = { detect(src: CanvasImageSource): Promise<Array<{ rawValue: string }>> };

export function canScanQr(): boolean {
  return typeof window !== "undefined" && ("BarcodeDetector" in window || isNative());
}

export function createWebDetector(): BarcodeDetectorLike | null {
  const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
  return BD ? new BD({ formats: ["qr_code"] }) : null;
}

export async function registerServiceWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || isNative()) return;
  if (process.env.NODE_ENV !== "production") return;
  try {
    await navigator.serviceWorker.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` });
  } catch {
    /* offline shell is optional */
  }
}

/** Web push permission (VAPID subscription happens server-side once a backend is configured). */
export async function requestPushPermission(): Promise<NotificationPermission | "unsupported"> {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  return Notification.requestPermission();
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Native: invite/relate links (App Links / Universal Links) open inside the app. */
export async function listenDeepLinks(navigate: (path: string) => void) {
  if (!isNative()) return () => {};
  const { App } = await import("@capacitor/app");
  const handle = await App.addListener("appUrlOpen", ({ url }) => {
    try {
      const u = new URL(url);
      navigate(u.pathname + u.search);
    } catch {
      /* ignore malformed links */
    }
  });
  return () => handle.remove();
}

/** Native push: asks permission and returns the FCM token to store in push_tokens. */
export async function registerNativePush(): Promise<string | null> {
  if (!isNative()) return null;
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const perm = await PushNotifications.requestPermissions();
  if (perm.receive !== "granted") return null;
  return new Promise((resolve) => {
    PushNotifications.addListener("registration", (t) => resolve(t.value));
    PushNotifications.addListener("registrationError", () => resolve(null));
    PushNotifications.register();
  });
}
