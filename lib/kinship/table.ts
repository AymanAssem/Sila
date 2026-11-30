/**
 * Kinship lookup table.
 *
 * Code letters (one per step, ego → target, gender of the person reached):
 *   F father · M mother · S son · D daughter · B brother · Z sister · H husband · W wife
 *
 * Arabic keeps paternal (عم / عمة) and maternal (خال / خالة) separate.
 * `arEg` holds the common Egyptian colloquial form where it differs.
 *
 * Run `pnpm kinship:doc` to regenerate docs/KINSHIP_TABLE.md for native-speaker review.
 */
export type KinshipEntry = {
  ar: string;
  arEg?: string;
  en: string;
  group: KinshipGroup;
};

export type KinshipGroup =
  | "parents"
  | "children"
  | "siblings"
  | "spouse"
  | "grandparents"
  | "great-grandparents"
  | "grandchildren"
  | "aunts-uncles"
  | "great-aunts-uncles"
  | "cousins"
  | "second-cousins"
  | "nieces-nephews"
  | "in-laws"
  | "step";

export const KINSHIP: Record<string, KinshipEntry> = {
  // Parents & children
  F: { ar: "والد / أب", arEg: "بابا", en: "Father", group: "parents" },
  M: { ar: "والدة / أم", arEg: "ماما", en: "Mother", group: "parents" },
  S: { ar: "ابن", en: "Son", group: "children" },
  D: { ar: "بنت / ابنة", en: "Daughter", group: "children" },

  // Siblings
  B: { ar: "أخ", en: "Brother", group: "siblings" },
  Z: { ar: "أخت", en: "Sister", group: "siblings" },

  // Spouse
  H: { ar: "زوج", en: "Husband", group: "spouse" },
  W: { ar: "زوجة", en: "Wife", group: "spouse" },

  // Grandparents
  FF: { ar: "جد (أبو الأب)", arEg: "جدو", en: "Grandfather (father's side)", group: "grandparents" },
  FM: { ar: "جدة (أم الأب)", arEg: "تيتا", en: "Grandmother (father's side)", group: "grandparents" },
  MF: { ar: "جد (أبو الأم)", arEg: "جدو", en: "Grandfather (mother's side)", group: "grandparents" },
  MM: { ar: "جدة (أم الأم)", arEg: "تيتا", en: "Grandmother (mother's side)", group: "grandparents" },

  // Great-grandparents
  FFF: { ar: "جد الأب (أبو الجد)", en: "Great-grandfather (father's father's father)", group: "great-grandparents" },
  FFM: { ar: "جدة الأب (أم الجد)", en: "Great-grandmother (father's father's mother)", group: "great-grandparents" },
  FMF: { ar: "جد الأب لأمه (أبو الجدة)", en: "Great-grandfather (father's mother's father)", group: "great-grandparents" },
  FMM: { ar: "جدة الأب لأمه (أم الجدة)", en: "Great-grandmother (father's mother's mother)", group: "great-grandparents" },
  MFF: { ar: "جد الأم (أبو الجد)", en: "Great-grandfather (mother's father's father)", group: "great-grandparents" },
  MFM: { ar: "جدة الأم (أم الجد)", en: "Great-grandmother (mother's father's mother)", group: "great-grandparents" },
  MMF: { ar: "جد الأم لأمها (أبو الجدة)", en: "Great-grandfather (mother's mother's father)", group: "great-grandparents" },
  MMM: { ar: "جدة الأم لأمها (أم الجدة)", en: "Great-grandmother (mother's mother's mother)", group: "great-grandparents" },

  // Grandchildren
  SS: { ar: "حفيد (ابن الابن)", en: "Grandson (son's son)", group: "grandchildren" },
  SD: { ar: "حفيدة (بنت الابن)", en: "Granddaughter (son's daughter)", group: "grandchildren" },
  DS: { ar: "حفيد (ابن البنت)", en: "Grandson (daughter's son)", group: "grandchildren" },
  DD: { ar: "حفيدة (بنت البنت)", en: "Granddaughter (daughter's daughter)", group: "grandchildren" },

  // Aunts & uncles
  FB: { ar: "عم", en: "Uncle (father's side)", group: "aunts-uncles" },
  FZ: { ar: "عمة", en: "Aunt (father's side)", group: "aunts-uncles" },
  MB: { ar: "خال", en: "Uncle (mother's side)", group: "aunts-uncles" },
  MZ: { ar: "خالة", en: "Aunt (mother's side)", group: "aunts-uncles" },
  FBW: { ar: "زوجة العم", arEg: "مرات عمك", en: "Aunt by marriage (father's brother's wife)", group: "aunts-uncles" },
  FZH: { ar: "زوج العمة", arEg: "جوز عمتك", en: "Uncle by marriage (father's sister's husband)", group: "aunts-uncles" },
  MBW: { ar: "زوجة الخال", arEg: "مرات خالك", en: "Aunt by marriage (mother's brother's wife)", group: "aunts-uncles" },
  MZH: { ar: "زوج الخالة", arEg: "جوز خالتك", en: "Uncle by marriage (mother's sister's husband)", group: "aunts-uncles" },

  // Great-aunts & great-uncles
  FFB: { ar: "عم الأب", en: "Great-uncle (father's paternal uncle)", group: "great-aunts-uncles" },
  FFZ: { ar: "عمة الأب", en: "Great-aunt (father's paternal aunt)", group: "great-aunts-uncles" },
  FMB: { ar: "خال الأب", en: "Great-uncle (father's maternal uncle)", group: "great-aunts-uncles" },
  FMZ: { ar: "خالة الأب", en: "Great-aunt (father's maternal aunt)", group: "great-aunts-uncles" },
  MFB: { ar: "عم الأم", en: "Great-uncle (mother's paternal uncle)", group: "great-aunts-uncles" },
  MFZ: { ar: "عمة الأم", en: "Great-aunt (mother's paternal aunt)", group: "great-aunts-uncles" },
  MMB: { ar: "خال الأم", en: "Great-uncle (mother's maternal uncle)", group: "great-aunts-uncles" },
  MMZ: { ar: "خالة الأم", en: "Great-aunt (mother's maternal aunt)", group: "great-aunts-uncles" },

  // First cousins
  FBS: { ar: "ابن عم", en: "Cousin (father's brother's son)", group: "cousins" },
  FBD: { ar: "بنت عم", en: "Cousin (father's brother's daughter)", group: "cousins" },
  FZS: { ar: "ابن عمة", en: "Cousin (father's sister's son)", group: "cousins" },
  FZD: { ar: "بنت عمة", en: "Cousin (father's sister's daughter)", group: "cousins" },
  MBS: { ar: "ابن خال", en: "Cousin (mother's brother's son)", group: "cousins" },
  MBD: { ar: "بنت خال", en: "Cousin (mother's brother's daughter)", group: "cousins" },
  MZS: { ar: "ابن خالة", en: "Cousin (mother's sister's son)", group: "cousins" },
  MZD: { ar: "بنت خالة", en: "Cousin (mother's sister's daughter)", group: "cousins" },

  // Cousins' children
  FBSS: { ar: "ابن ابن عم", en: "Cousin's son (father's side)", group: "cousins" },
  FBSD: { ar: "بنت ابن عم", en: "Cousin's daughter (father's side)", group: "cousins" },
  FBDS: { ar: "ابن بنت عم", en: "Cousin's son (father's side)", group: "cousins" },
  FBDD: { ar: "بنت بنت عم", en: "Cousin's daughter (father's side)", group: "cousins" },
  MZSS: { ar: "ابن ابن خالة", en: "Cousin's son (mother's side)", group: "cousins" },
  MBSS: { ar: "ابن ابن خال", en: "Cousin's son (mother's side)", group: "cousins" },

  // Parents' cousins
  FFBS: { ar: "ابن عم الأب", en: "Father's cousin", group: "second-cousins" },
  FFBD: { ar: "بنت عم الأب", en: "Father's cousin", group: "second-cousins" },
  MFBS: { ar: "ابن عم الأم", en: "Mother's cousin", group: "second-cousins" },
  MMZD: { ar: "بنت خالة الأم", en: "Mother's cousin", group: "second-cousins" },

  // Second cousins
  FFBSS: { ar: "ابن ابن عم الأب", en: "Second cousin (father's side)", group: "second-cousins" },
  FFBSD: { ar: "بنت ابن عم الأب", en: "Second cousin (father's side)", group: "second-cousins" },

  // Nieces & nephews
  BS: { ar: "ابن أخ", en: "Nephew (brother's son)", group: "nieces-nephews" },
  BD: { ar: "بنت أخ", en: "Niece (brother's daughter)", group: "nieces-nephews" },
  ZS: { ar: "ابن أخت", en: "Nephew (sister's son)", group: "nieces-nephews" },
  ZD: { ar: "بنت أخت", en: "Niece (sister's daughter)", group: "nieces-nephews" },
  BSS: { ar: "ابن ابن الأخ", en: "Grandnephew (brother's grandson)", group: "nieces-nephews" },
  BSD: { ar: "بنت ابن الأخ", en: "Grandniece (brother's granddaughter)", group: "nieces-nephews" },
  ZDS: { ar: "ابن بنت الأخت", en: "Grandnephew (sister's grandson)", group: "nieces-nephews" },

  // Siblings' spouses
  BW: { ar: "زوجة الأخ", arEg: "مرات الأخ", en: "Sister-in-law (brother's wife)", group: "in-laws" },
  ZH: { ar: "زوج الأخت", arEg: "جوز الأخت", en: "Brother-in-law (sister's husband)", group: "in-laws" },

  // Spouse's family
  HF: { ar: "حمو / والد الزوج", en: "Father-in-law", group: "in-laws" },
  HM: { ar: "حماة / والدة الزوج", en: "Mother-in-law", group: "in-laws" },
  WF: { ar: "حمو / والد الزوجة", en: "Father-in-law", group: "in-laws" },
  WM: { ar: "حماة / والدة الزوجة", en: "Mother-in-law", group: "in-laws" },
  HB: { ar: "أخو الزوج", arEg: "سلف", en: "Brother-in-law (husband's brother)", group: "in-laws" },
  HZ: { ar: "أخت الزوج", en: "Sister-in-law (husband's sister)", group: "in-laws" },
  WB: { ar: "أخو الزوجة", arEg: "نسيب", en: "Brother-in-law (wife's brother)", group: "in-laws" },
  WZ: { ar: "أخت الزوجة", en: "Sister-in-law (wife's sister)", group: "in-laws" },

  // Children's spouses
  SW: { ar: "زوجة الابن", arEg: "مرات الابن", en: "Daughter-in-law", group: "in-laws" },
  DH: { ar: "زوج البنت", arEg: "جوز البنت", en: "Son-in-law", group: "in-laws" },

  // Step relations
  FW: { ar: "زوجة الأب", arEg: "مرات الأب", en: "Stepmother", group: "step" },
  MH: { ar: "زوج الأم", arEg: "جوز الأم", en: "Stepfather", group: "step" },
  HS: { ar: "ابن الزوج", en: "Stepson (husband's son)", group: "step" },
  HD: { ar: "بنت الزوج", en: "Stepdaughter (husband's daughter)", group: "step" },
  WS: { ar: "ابن الزوجة", en: "Stepson (wife's son)", group: "step" },
  WD: { ar: "بنت الزوجة", en: "Stepdaughter (wife's daughter)", group: "step" },
};
