export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
/** Demo mode = no backend configured. The GitHub Pages build runs in demo mode. */
export const IS_DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY;
export const APP_VERSION = "0.1.0";
export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";

export function siteOrigin(): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, "");
  if (typeof window !== "undefined") return window.location.origin + BASE_PATH;
  return "";
}
