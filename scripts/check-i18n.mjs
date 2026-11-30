// Fails when ar.json and en.json don't have exactly the same keys (plan §14).
import { readFileSync } from "node:fs";
const flat = (o, p = "") =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
const ar = new Set(flat(JSON.parse(readFileSync("messages/ar.json", "utf8"))));
const en = new Set(flat(JSON.parse(readFileSync("messages/en.json", "utf8"))));
const missingAr = [...en].filter((k) => !ar.has(k));
const missingEn = [...ar].filter((k) => !en.has(k));
if (missingAr.length || missingEn.length) {
  console.error("Missing in ar.json:", missingAr);
  console.error("Missing in en.json:", missingEn);
  process.exit(1);
}
console.log(`i18n OK: ${en.size} keys in both languages`);
