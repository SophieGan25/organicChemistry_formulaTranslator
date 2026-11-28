// Name building blocks shared by the namer (alphabetical order), the renderers and the name parsers.
// The stems are spelled the same in English and German (IUPAC German: Octan, Decan, Icosan).

/** STEMS[n] = stem for a chain or ring of n carbons, n = 1…20 */
export const STEMS = [
  "", "meth", "eth", "prop", "but", "pent", "hex", "hept", "oct", "non", "dec",
  "undec", "dodec", "tridec", "tetradec", "pentadec", "hexadec", "heptadec", "octadec", "nonadec", "icos",
];
export const MAX_CHAIN = STEMS.length - 1;

/** MULTIPLIERS[n] = prefix for n identical simple parts: dimethyl, diene, diol */
export const MULTIPLIERS = ["", "", "di", "tri", "tetra", "penta", "hexa", "hepta", "octa", "nona", "deca"];
/** COMPLEX_MULTIPLIERS[n] = prefix for n identical groups written in parentheses: bis(1-methylethyl) */
export const COMPLEX_MULTIPLIERS = ["", "", "bis", "tris", "tetrakis", "pentakis", "hexakis"];

export type Lang = "en" | "de";

/** Groups that are only ever named as prefixes (or, for hydroxy, when -ol is not available) */
export type SimplePrefix = "fluoro" | "chloro" | "bromo" | "iodo" | "nitro" | "hydroxy";

export const SIMPLE_PREFIX: Record<SimplePrefix, Record<Lang, string>> = {
  fluoro: { en: "fluoro", de: "fluor" },
  chloro: { en: "chloro", de: "chlor" },
  bromo: { en: "bromo", de: "brom" },
  iodo: { en: "iodo", de: "iod" },
  nitro: { en: "nitro", de: "nitro" },
  hydroxy: { en: "hydroxy", de: "hydroxy" },
};

export const HALOGENS: Record<string, SimplePrefix> = { F: "fluoro", Cl: "chloro", Br: "bromo", I: "iodo" };

export const WORDS: Record<Lang, { ane: string; ene: string; yne: string; ol: string; yl: string; cyclo: string; benzene: string; phenol: string; phenyl: string }> = {
  en: { ane: "ane", ene: "ene", yne: "yne", ol: "ol", yl: "yl", cyclo: "cyclo", benzene: "benzene", phenol: "phenol", phenyl: "phenyl" },
  de: { ane: "an", ene: "en", yne: "in", ol: "ol", yl: "yl", cyclo: "cyclo", benzene: "benzol", phenol: "phenol", phenyl: "phenyl" },
};
