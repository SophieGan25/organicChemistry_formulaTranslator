// Name building blocks shared by the namer (alphabetical order), the renderers and the name parsers.
// The stems are spelled the same in English and German (IUPAC German: Octan, Decan, Icosan).

const UNITS = ["", "hen", "do", "tri", "tetra", "penta", "hexa", "hepta", "octa", "nona"];
const TENS = ["", "", "cos", "triacont", "tetracont", "pentacont", "hexacont", "heptacont", "octacont", "nonacont"];
/** STEMS[n] = stem for a chain or ring of n carbons, n = 1…99: meth, eth … icos, henicos, docos … triacont … nonanonacont */
export const STEMS = [
  "", "meth", "eth", "prop", "but", "pent", "hex", "hept", "oct", "non", "dec",
  "undec", "dodec", "tridec", "tetradec", "pentadec", "hexadec", "heptadec", "octadec", "nonadec", "icos", "henicos",
  ...Array.from({ length: 78 }, (_, i) => UNITS[(i + 22) % 10] + TENS[Math.floor((i + 22) / 10)]),
];
export const MAX_CHAIN = STEMS.length - 1;

/** MULTIPLIERS[n] = prefix for n identical simple parts: dimethyl, diene, diol */
export const MULTIPLIERS = ["", "", "di", "tri", "tetra", "penta", "hexa", "hepta", "octa", "nona", "deca"];
/** COMPLEX_MULTIPLIERS[n] = prefix for n identical groups written in parentheses: bis(1-methylethyl) */
export const COMPLEX_MULTIPLIERS = ["", "", "bis", "tris", "tetrakis", "pentakis", "hexakis"];

export type Lang = "en" | "de";

/**
 * A ring with oxygen or nitrogen that has a name of its own.
 * `atoms`: the elements in numbering order (the atom that is not carbon is 1, oxygen before nitrogen).
 * `orders`: the ring bonds 1–2, 2–3 … n–1; a ring with double bonds here is aromatic.
 * `nh`: the nitrogen atoms of an aromatic ring that carry a hydrogen or a group (1H-pyrrole).
 */
export interface HeteroRing extends Record<Lang, string> {
  atoms: string;
  orders: (1 | 2)[];
  nh?: number[];
}
const SINGLE: (1 | 2)[] = [1, 1, 1, 1, 1, 1];
export const HETERO_RINGS: HeteroRing[] = [
  { atoms: "OCC", orders: SINGLE.slice(0, 3), en: "oxirane", de: "oxiran" },
  { atoms: "NCC", orders: SINGLE.slice(0, 3), en: "aziridine", de: "aziridin" },
  { atoms: "OCCC", orders: SINGLE.slice(0, 4), en: "oxetane", de: "oxetan" },
  { atoms: "NCCC", orders: SINGLE.slice(0, 4), en: "azetidine", de: "azetidin" },
  { atoms: "OCCCC", orders: SINGLE.slice(0, 5), en: "oxolane", de: "oxolan" },
  { atoms: "NCCCC", orders: SINGLE.slice(0, 5), en: "pyrrolidine", de: "pyrrolidin" },
  { atoms: "OCOCC", orders: SINGLE.slice(0, 5), en: "1,3-dioxolane", de: "1,3-dioxolan" },
  { atoms: "OCCCCC", orders: SINGLE, en: "oxane", de: "oxan" },
  { atoms: "NCCCCC", orders: SINGLE, en: "piperidine", de: "piperidin" },
  { atoms: "OCOCCC", orders: SINGLE, en: "1,3-dioxane", de: "1,3-dioxan" },
  { atoms: "OCCOCC", orders: SINGLE, en: "1,4-dioxane", de: "1,4-dioxan" },
  { atoms: "OCCNCC", orders: SINGLE, en: "morpholine", de: "morpholin" },
  { atoms: "NCCNCC", orders: SINGLE, en: "piperazine", de: "piperazin" },
  { atoms: "OCCCC", orders: [1, 2, 1, 2, 1], en: "furan", de: "furan" },
  { atoms: "NCCCC", orders: [1, 2, 1, 2, 1], nh: [1], en: "1H-pyrrole", de: "1H-pyrrol" },
  { atoms: "NCNCC", orders: [1, 2, 1, 2, 1], nh: [1], en: "1H-imidazole", de: "1H-imidazol" },
  { atoms: "NCCCCC", orders: [2, 1, 2, 1, 2, 1], en: "pyridine", de: "pyridin" },
  { atoms: "NNCCCC", orders: [1, 2, 1, 2, 1, 2], en: "pyridazine", de: "pyridazin" },
  { atoms: "NCNCCC", orders: [2, 1, 2, 1, 2, 1], en: "pyrimidine", de: "pyrimidin" },
  { atoms: "NCCNCC", orders: [2, 1, 2, 1, 2, 1], en: "pyrazine", de: "pyrazin" },
];

/** Groups that are only ever named as prefixes, and groups named as prefixes when another group gives the ending */
export type SimplePrefix = "fluoro" | "chloro" | "bromo" | "iodo" | "nitro" | "hydroxy" | "oxo" | "amino" | "cyano";

export const SIMPLE_PREFIX: Record<SimplePrefix, Record<Lang, string>> = {
  fluoro: { en: "fluoro", de: "fluor" },
  chloro: { en: "chloro", de: "chlor" },
  bromo: { en: "bromo", de: "brom" },
  iodo: { en: "iodo", de: "iod" },
  nitro: { en: "nitro", de: "nitro" },
  hydroxy: { en: "hydroxy", de: "hydroxy" },
  oxo: { en: "oxo", de: "oxo" },
  amino: { en: "amino", de: "amino" },
  cyano: { en: "cyano", de: "cyan" },
};

export const HALOGENS: Record<string, SimplePrefix> = { F: "fluoro", Cl: "chloro", Br: "bromo", I: "iodo" };

interface Words {
  ane: string;
  ene: string;
  yne: string;
  yl: string;
  ylidene: string;
  oxy: string;
  cyclo: string;
  bicyclo: string;
  spiro: string;
  naphthalene: string;
  benzene: string;
  phenyl: string;
  phenoxy: string;
  /** the endings of the principal group */
  ol: string;
  amine: string;
  one: string;
  al: string;
  oic: string;
  oate: string;
  carbaldehyde: string;
  carboxylic: string;
  carboxylate: string;
  amide: string;
  nitrile: string;
  carboxamide: string;
  carbonitrile: string;
  /** benzene with one such group has a name of its own */
  retained: { ol: string; amine: string; carbaldehyde: string; carboxylic: string; carboxylate: string; carboxamide: string; carbonitrile: string };
}
export const WORDS: Record<Lang, Words> = {
  en: {
    ane: "ane", ene: "ene", yne: "yne", yl: "yl", ylidene: "ylidene", oxy: "oxy", cyclo: "cyclo", bicyclo: "bicyclo", spiro: "spiro", naphthalene: "naphthalene", benzene: "benzene", phenyl: "phenyl", phenoxy: "phenoxy",
    ol: "ol", amine: "amine", one: "one", al: "al", oic: "oic acid", oate: "oate", carbaldehyde: "carbaldehyde", carboxylic: "carboxylic acid", carboxylate: "carboxylate", amide: "amide", nitrile: "nitrile", carboxamide: "carboxamide", carbonitrile: "carbonitrile",
    retained: { ol: "phenol", amine: "aniline", carbaldehyde: "benzaldehyde", carboxylic: "benzoic acid", carboxylate: "benzoate", carboxamide: "benzamide", carbonitrile: "benzonitrile" },
  },
  de: {
    ane: "an", ene: "en", yne: "in", yl: "yl", ylidene: "yliden", oxy: "oxy", cyclo: "cyclo", bicyclo: "bicyclo", spiro: "spiro", naphthalene: "naphthalin", benzene: "benzol", phenyl: "phenyl", phenoxy: "phenoxy",
    ol: "ol", amine: "amin", one: "on", al: "al", oic: "säure", oate: "oat", carbaldehyde: "carbaldehyd", carboxylic: "carbonsäure", carboxylate: "carboxylat", amide: "amid", nitrile: "nitril", carboxamide: "carboxamid", carbonitrile: "carbonitril",
    retained: { ol: "phenol", amine: "anilin", carbaldehyde: "benzaldehyd", carboxylic: "benzoesäure", carboxylate: "benzoat", carboxamide: "benzamid", carbonitrile: "benzonitril" },
  },
};
