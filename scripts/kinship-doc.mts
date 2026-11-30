// Generates docs/KINSHIP_TABLE.md from lib/kinship/table.ts for native-speaker review.
// Run: pnpm kinship:doc
import { writeFileSync, mkdirSync } from "node:fs";
import { KINSHIP } from "../lib/kinship/table.ts";

const LETTERS = "F father · M mother · S son · D daughter · B brother · Z sister · H husband · W wife";
const groups = new Map<string, string[]>();
for (const [code, e] of Object.entries(KINSHIP)) {
  const rows = groups.get(e.group) ?? [];
  rows.push(`| \`${code}\` | ${e.ar} | ${e.arEg ?? ""} | ${e.en} | ☐ |`);
  groups.set(e.group, rows);
}
let md = `# Kinship table (generated)\n\n> Generated from \`lib/kinship/table.ts\` by \`pnpm kinship:doc\`. Do not edit by hand.\n> **Reviewer:** tick ☐ → ☑ when the Arabic and English labels are correct, or write the correction next to it.\n\nCode letters: ${LETTERS}. Codes read from you outward (FBS = father's brother's son).\n\nTotal codes: **${Object.keys(KINSHIP).length}**.\n`;
for (const [group, rows] of groups) {
  md += `\n## ${group}\n\n| Code | Arabic (MSA) | Egyptian | English | OK? |\n| --- | --- | --- | --- | --- |\n${rows.join("\n")}\n`;
}
mkdirSync("docs", { recursive: true });
writeFileSync("docs/KINSHIP_TABLE.md", md);
console.log(`Wrote docs/KINSHIP_TABLE.md (${Object.keys(KINSHIP).length} codes)`);
