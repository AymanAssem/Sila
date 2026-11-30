/** Sensitive-data detector for favor text (plan M6). */
export type SensitiveKind = "phone" | "nationalId" | "passport" | "email";

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export function normalizeDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

const PATTERNS: Array<[SensitiveKind, RegExp]> = [
  ["nationalId", /(?<!\d)[23]\d{13}(?!\d)/],
  ["phone", /(?<![\d+])(?:\+?20|0020)?0?1[0125]\d{8}(?!\d)/],
  ["passport", /\b[A-Z]{1,2}\d{7,8}\b/],
  ["email", /[\w.+-]+@[\w-]+\.[\w.-]+/],
];

export function detectSensitive(text: string): SensitiveKind[] {
  // Join digit groups written with spaces or dashes ("010 1234-5678").
  const t = normalizeDigits(text).replace(/(?<=\d)[\s-](?=\d)/g, "");
  return PATTERNS.filter(([, re]) => re.test(t)).map(([kind]) => kind);
}
