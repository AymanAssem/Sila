import { KINSHIP } from "./table";

export type Gender = "male" | "female";
export type FamilyStep = "parent" | "child" | "sibling" | "spouse";
export type SocialStep = "friend" | "colleague" | "neighbor" | "other";
export type StepKind = FamilyStep | SocialStep;

/** One hop of a path, ego → target. `gender` is the gender of the person reached. */
export type PathStep = {
  step: StepKind;
  gender: Gender;
  name?: string | null;
};

export type KinshipLabel = {
  ar: string;
  en: string;
  /** Normalised family code, e.g. "FBS"; null when the path has non-family steps. */
  code: string | null;
  /** true when no table entry matched and the phrase was generated step by step. */
  generated: boolean;
};

const FAMILY: ReadonlySet<StepKind> = new Set(["parent", "child", "sibling", "spouse"]);

export function isFamilyStep(step: StepKind): step is FamilyStep {
  return FAMILY.has(step);
}

export function stepLetter(step: FamilyStep, gender: Gender): string {
  const male = gender === "male";
  switch (step) {
    case "parent":
      return male ? "F" : "M";
    case "child":
      return male ? "S" : "D";
    case "sibling":
      return male ? "B" : "Z";
    case "spouse":
      return male ? "H" : "W";
  }
}

export function toCode(steps: PathStep[]): string {
  return steps
    .map((s) => {
      if (!isFamilyStep(s.step)) throw new Error(`non-family step: ${s.step}`);
      return stepLetter(s.step, s.gender);
    })
    .join("");
}

/**
 * Normalisation (plan §6.3). Half-siblings are out of scope for the MVP, so a
 * parent's child is a sibling and a sibling's parent is a parent.
 */
const RULES: Array<[RegExp, string]> = [
  [/[FM]S/, "B"],
  [/[FM]D/, "Z"],
  [/[BZ]F/, "F"],
  [/[BZ]M/, "M"],
  [/[BZ]B/, "B"],
  [/[BZ]Z/, "Z"],
];

export function normalize(code: string): string {
  let current = code;
  for (let guard = 0; guard < 20; guard++) {
    let changed = false;
    for (const [re, rep] of RULES) {
      // Never reduce to an empty code; a whole-code match like "FS" is still a sibling.
      if (re.test(current)) {
        current = current.replace(re, rep);
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }
  return current;
}

// ---------- Arabic helpers ----------

const AR_CONSTRUCT: Record<string, string> = {
  F: "والد",
  M: "والدة",
  S: "ابن",
  D: "بنت",
  B: "أخ",
  Z: "أخت",
  H: "زوج",
  W: "زوجة",
};

const EN_WORD: Record<string, string> = {
  F: "father",
  M: "mother",
  S: "son",
  D: "daughter",
  B: "brother",
  Z: "sister",
  H: "husband",
  W: "wife",
};

/** "والد / أب" → "والد"; "جد (أبو الأب)" → "جد". */
export function arShort(label: string): string {
  return label.split(" (")[0].split(" / ")[0].trim();
}

/** "Cousin (father's brother's son)" → "cousin". */
export function enShort(label: string): string {
  return label.split(" (")[0].trim().toLowerCase();
}

/** Adds the 2nd-person possessive "ـك" to the last word of an Arabic phrase. */
export function arPossessive(phrase: string): string {
  const words = phrase.split(" ");
  let last = words.pop() ?? "";
  if (last.startsWith("ال")) last = last.slice(2);
  if (last === "أخ") last = "أخيك";
  else if (last === "أب") last = "أبيك";
  else if (last.endsWith("ة")) last = last.slice(0, -1) + "تك";
  else last = last + "ك";
  return [...words, last].join(" ");
}

/** Splits a code into the longest table segments, ego-first. */
function segment(code: string): string[] {
  const parts: string[] = [];
  let i = 0;
  while (i < code.length) {
    let found = 1;
    for (let len = code.length - i; len >= 1; len--) {
      const piece = code.slice(i, i + len);
      if (len === 1 || KINSHIP[piece]) {
        found = len;
        break;
      }
    }
    parts.push(code.slice(i, i + found));
    i += found;
  }
  return parts;
}

function segAr(seg: string): string {
  return KINSHIP[seg] ? arShort(KINSHIP[seg].ar) : AR_CONSTRUCT[seg];
}

function segEn(seg: string): string {
  return KINSHIP[seg] ? enShort(KINSHIP[seg].en) : EN_WORD[seg];
}

/** Generated phrase, e.g. MFBSD → "بنت ابن عم والدتك" / "your mother's cousin's daughter". */
export function phraseFor(code: string): { ar: string; en: string } {
  const segs = segment(code);
  const en = "your " + segs.map(segEn).join("'s ");
  const arParts = segs.map(segAr).reverse(); // target first (Arabic idafa)
  arParts[arParts.length - 1] = arPossessive(arParts[arParts.length - 1]);
  return { ar: arParts.join(" "), en };
}

export function familyLabel(code: string): KinshipLabel {
  const norm = normalize(code);
  const entry = KINSHIP[norm];
  if (entry) return { ar: entry.ar, en: entry.en, code: norm, generated: false };
  const p = phraseFor(norm);
  return { ar: p.ar, en: capitalize(p.en), code: norm, generated: true };
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- Non-family paths ----------

const SOCIAL_AR: Record<SocialStep, [string, string]> = {
  friend: ["صديق", "صديقة"],
  colleague: ["زميل", "زميلة"],
  neighbor: ["جار", "جارة"],
  other: ["معرفة", "معرفة"],
};

const SOCIAL_EN: Record<SocialStep, string> = {
  friend: "friend",
  colleague: "colleague",
  neighbor: "neighbor",
  other: "acquaintance",
};

type Described = { ar: string; en: string };

/** Describes the person at the end of `steps` *as seen from ego*, possessive form. */
function describePossessive(steps: PathStep[]): Described {
  const last = steps[steps.length - 1];
  const name = last.name ? ` ${last.name}` : "";
  if (steps.every((s) => isFamilyStep(s.step))) {
    const code = normalize(toCode(steps));
    const entry = KINSHIP[code];
    const arBase = entry ? arShort(entry.ar) : phraseFor(code).ar;
    const ar = entry ? arPossessive(arBase) : arBase;
    const en = entry ? "your " + enShort(entry.en) : phraseFor(code).en;
    return { ar: ar + name, en: en + name };
  }
  if (steps.length === 1) {
    // e.g. "your colleague Lina" / "زميلتك Lina"
    const st = last.step as SocialStep;
    const [m, f] = SOCIAL_AR[st];
    return { ar: arPossessive(last.gender === "female" ? f : m) + name, en: `your ${SOCIAL_EN[st]}${name}` };
  }
  // Ends in a social step or contains one earlier.
  const d = describe(steps);
  return { ar: d.ar + name, en: d.en.charAt(0).toLowerCase() + d.en.slice(1) + name };
}

/** Free description of the target, e.g. "a friend of your cousin Youssef". */
function describe(steps: PathStep[]): Described {
  const last = steps[steps.length - 1];
  const prefix = steps.slice(0, -1);
  if (!isFamilyStep(last.step)) {
    const [m, f] = SOCIAL_AR[last.step];
    const arWord = last.gender === "female" ? f : m;
    const enWord = SOCIAL_EN[last.step];
    if (prefix.length === 0) return { ar: arWord, en: capitalize(enWord) };
    const p = describePossessive(prefix);
    return { ar: `${arWord} ${p.ar}`, en: `A ${enWord} of ${p.en}` };
  }
  // Last step is family but the path contains a social step earlier:
  // group the trailing family run and attach it to the social prefix.
  let cut = steps.length - 1;
  while (cut > 0 && isFamilyStep(steps[cut - 1].step)) cut--;
  const run = steps.slice(cut);
  const head = steps.slice(0, cut);
  const code = normalize(toCode(run));
  const entry = KINSHIP[code];
  const arRel = entry ? arShort(entry.ar) : phraseFor(code).ar;
  const enRel = entry ? enShort(entry.en) : phraseFor(code).en.replace(/^your /, "");
  const p = describePossessive(head);
  return { ar: `${arRel} ${p.ar}`, en: `The ${enRel} of ${p.en}` };
}

/** Main entry point: label for a full path from ego to target. */
export function labelForPath(steps: PathStep[]): KinshipLabel {
  if (steps.length === 0) return { ar: "أنت", en: "You", code: "", generated: false };
  if (steps.every((s) => isFamilyStep(s.step))) return familyLabel(toCode(steps));
  const d = describe(steps);
  return { ar: d.ar, en: d.en, code: null, generated: true };
}

const INVERSE: Record<StepKind, StepKind> = {
  parent: "child",
  child: "parent",
  sibling: "sibling",
  spouse: "spouse",
  friend: "friend",
  colleague: "colleague",
  neighbor: "neighbor",
  other: "other",
};

/**
 * Reverses a path so it reads target → ego. `egoGender` is needed because each
 * step carries the gender of the person reached.
 */
export function reversePath(steps: PathStep[], egoGender: Gender, egoName?: string): PathStep[] {
  const out: PathStep[] = [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const reached = i === 0 ? { gender: egoGender, name: egoName ?? null } : steps[i - 1];
    out.push({ step: INVERSE[steps[i].step], gender: reached.gender, name: reached.name ?? null });
  }
  return out;
}
