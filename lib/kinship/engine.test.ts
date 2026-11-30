import { describe, expect, it } from "vitest";
import {
  arPossessive,
  familyLabel,
  labelForPath,
  normalize,
  phraseFor,
  reversePath,
  toCode,
  type Gender,
  type PathStep,
} from "./engine";
import { KINSHIP } from "./table";

const LETTER_TO_STEP: Record<string, PathStep> = {
  F: { step: "parent", gender: "male" },
  M: { step: "parent", gender: "female" },
  S: { step: "child", gender: "male" },
  D: { step: "child", gender: "female" },
  B: { step: "sibling", gender: "male" },
  Z: { step: "sibling", gender: "female" },
  H: { step: "spouse", gender: "male" },
  W: { step: "spouse", gender: "female" },
};

const steps = (code: string): PathStep[] => code.split("").map((c) => ({ ...LETTER_TO_STEP[c] }));

describe("kinship table", () => {
  it("has at least 80 codes", () => {
    expect(Object.keys(KINSHIP).length).toBeGreaterThanOrEqual(80);
  });

  for (const [code, entry] of Object.entries(KINSHIP)) {
    it(`${code} resolves to its table entry in both languages`, () => {
      expect(toCode(steps(code))).toBe(code);
      expect(normalize(code)).toBe(code); // table keys are already normal
      const label = labelForPath(steps(code));
      expect(label).toEqual({ ar: entry.ar, en: entry.en, code, generated: false });
      expect(entry.ar.length).toBeGreaterThan(0);
      expect(entry.en.length).toBeGreaterThan(0);
    });
  }
});

describe("plan §6 examples", () => {
  const cases: Array<[string, string, string]> = [
    ["F", "والد / أب", "Father"],
    ["FF", "جد (أبو الأب)", "Grandfather (father's side)"],
    ["MF", "جد (أبو الأم)", "Grandfather (mother's side)"],
    ["FB", "عم", "Uncle (father's side)"],
    ["MB", "خال", "Uncle (mother's side)"],
    ["FZ", "عمة", "Aunt (father's side)"],
    ["MZ", "خالة", "Aunt (mother's side)"],
    ["FBS", "ابن عم", "Cousin (father's brother's son)"],
    ["FBD", "بنت عم", "Cousin (father's brother's daughter)"],
    ["MZS", "ابن خالة", "Cousin (mother's sister's son)"],
    ["FBSS", "ابن ابن عم", "Cousin's son (father's side)"],
    ["FFBS", "ابن عم الأب", "Father's cousin"],
    ["BS", "ابن أخ", "Nephew (brother's son)"],
    ["ZD", "بنت أخت", "Niece (sister's daughter)"],
    ["WF", "حمو / والد الزوجة", "Father-in-law"],
    ["BW", "زوجة الأخ", "Sister-in-law (brother's wife)"],
  ];
  for (const [code, ar, en] of cases) {
    it(code, () => {
      const l = familyLabel(code);
      expect(l.ar).toBe(ar);
      expect(l.en).toBe(en);
    });
  }
  it("keeps Egyptian colloquial for brother's wife", () => {
    expect(KINSHIP.BW.arEg).toBe("مرات الأخ");
  });
});

describe("normalisation", () => {
  it("parent's son is a brother", () => expect(normalize("FS")).toBe("B"));
  it("mother's daughter is a sister", () => expect(normalize("MD")).toBe("Z"));
  it("grandfather's son is an uncle", () => expect(normalize("FFS")).toBe("FB"));
  it("sibling's father is father", () => expect(normalize("BF")).toBe("F"));
  it("grandmother's son's son is a cousin", () => expect(normalize("FMSS")).toBe("FBS"));
  it("father's wife who is not mother stays stepmother", () =>
    expect(familyLabel("FW").en).toBe("Stepmother"));
  it("labels a non-normal path through the table", () => {
    expect(familyLabel("MFSD")).toMatchObject({ ar: "بنت خال", code: "MBD", generated: false });
  });
});

describe("fallback phrasing", () => {
  it("Arabic possessive suffix", () => {
    expect(arPossessive("خالة")).toBe("خالتك");
    expect(arPossessive("ابن عم")).toBe("ابن عمك");
    expect(arPossessive("عم الأب")).toBe("عم أبيك");
    expect(arPossessive("زوجة الأخ")).toBe("زوجة أخيك");
    expect(arPossessive("والدة")).toBe("والدتك");
  });
  it("mother's cousin's daughter", () => {
    const p = phraseFor("MFBSD");
    expect(p.en).toBe("your mother's cousin's daughter");
    expect(p.ar).toBe("بنت ابن عم أمك");
  });
  it("generates a phrase for a 7-step path in both languages", () => {
    const l = familyLabel("FFBSSSD");
    expect(l.generated).toBe(true);
    expect(l.en).toBe("Your second cousin's granddaughter");
    expect(l.ar).toBe("حفيدة ابن ابن عم أبيك");
  });
  it("generated phrase for a cousin's grandchild", () => {
    const l = familyLabel("MZSSD");
    expect(l.generated).toBe(true);
    expect(l.en).toBe("Your cousin's son's daughter");
    expect(l.ar).toBe("بنت ابن ابن خالتك");
  });
});

describe("non-family paths", () => {
  it("direct friend", () => {
    const l = labelForPath([{ step: "friend", gender: "female", name: "Lina" }]);
    expect(l).toMatchObject({ ar: "صديقة", en: "Friend", code: null });
  });
  it("a friend of your cousin Youssef", () => {
    const l = labelForPath([
      { step: "parent", gender: "male" },
      { step: "sibling", gender: "male" },
      { step: "child", gender: "male", name: "Youssef" },
      { step: "friend", gender: "male", name: "Hany" },
    ]);
    expect(l.en).toBe("A friend of your cousin Youssef");
    expect(l.ar).toBe("صديق ابن عمك Youssef");
  });
  it("the brother of your colleague", () => {
    const l = labelForPath([
      { step: "colleague", gender: "female", name: "Lina" },
      { step: "sibling", gender: "male" },
    ]);
    expect(l.en).toBe("The brother of your colleague Lina");
    expect(l.ar).toBe("أخ زميلتك Lina");
  });
});

describe("symmetry (A→B and B→A)", () => {
  const pairs: Array<[string, Gender, string]> = [
    // code ego→target, ego gender, expected code target→ego
    ["F", "male", "S"],
    ["M", "female", "D"],
    ["FB", "male", "BS"],
    ["FB", "female", "BD"],
    ["MZ", "male", "ZS"],
    ["FF", "female", "SD"],
    ["MM", "male", "DS"],
    ["FBS", "male", "FBS"],
    ["MZD", "female", "MZD"],
    ["WF", "male", "DH"],
    ["BW", "female", "HZ"],
    ["H", "female", "W"],
    ["ZD", "male", "MB"],
  ];
  for (const [code, ego, expected] of pairs) {
    it(`${code} (ego ${ego}) ↔ ${expected}`, () => {
      const rev = reversePath(steps(code), ego);
      expect(normalize(toCode(rev))).toBe(expected);
      expect(familyLabel(toCode(rev)).generated).toBe(false);
    });
  }
});
