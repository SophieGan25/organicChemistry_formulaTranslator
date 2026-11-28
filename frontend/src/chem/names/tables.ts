// Name building blocks shared by the namer (alphabetical order), the renderers and the name parsers.
// The stems are spelled the same in English and German (IUPAC German: Octan, Decan, Icosan).

/** STEMS[n] = stem for a chain of n carbons, n = 1…20 */
export const STEMS = [
  "", "meth", "eth", "prop", "but", "pent", "hex", "hept", "oct", "non", "dec",
  "undec", "dodec", "tridec", "tetradec", "pentadec", "hexadec", "heptadec", "octadec", "nonadec", "icos",
];
export const MAX_CHAIN = STEMS.length - 1;

/** MULTIPLIERS[n] = prefix for n identical substituents */
export const MULTIPLIERS = ["", "", "di", "tri", "tetra", "penta", "hexa", "hepta", "octa", "nona", "deca"];

export type Lang = "en" | "de";

/** Suffix of a saturated parent chain: pentane / Pentan */
export const ALKANE_SUFFIX: Record<Lang, string> = { en: "ane", de: "an" };

/** Name of an unbranched alkyl group, used for alphabetical order in both languages */
export const alkyl = (carbons: number) => `${STEMS[carbons]}yl`;
