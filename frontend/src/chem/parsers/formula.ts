// Molecular formulas: writing one for a structure, recognising one in typed text,
// and the readings of text typed without capital letters (§4.2).
import type { Graph } from "../graph";
import { formulaCounts } from "../isomers/surgeRun";

/** Element symbols up to lawrencium. Text in lower case is checked against all of them (co2 = CO2 or Co2). */
export const ELEMENTS = new Set(
  (
    "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe " +
    "Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr"
  ).split(" "),
);

/** Atom count per element of a structure, hydrogens included. */
export function elementCounts(g: Graph): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (el: string, n: number) => n && counts.set(el, (counts.get(el) ?? 0) + n);
  for (const a of g.atoms) {
    add(a.el, 1);
    add("H", a.h);
  }
  return counts;
}

/** Hill order: carbon, hydrogen, then the other elements by alphabet. */
export function molecularFormula(g: Graph): string {
  const counts = elementCounts(g);
  const rest = [...counts.keys()].filter((el) => el !== "C" && el !== "H").sort();
  const order = counts.has("C") ? ["C", "H", ...rest] : [...counts.keys()].sort();
  return order.filter((el) => counts.has(el)).map((el) => el + (counts.get(el)! > 1 ? counts.get(el) : "")).join("");
}

const SYMBOLS = /[A-Z][a-z]?\d*/g;

/** Element symbols with counts, each element once: C2H6O, NaCl. CH3OH is not one (H twice): it is a condensed formula. */
export function isMolecular(text: string): boolean {
  const parts = text.match(SYMBOLS) ?? [];
  const elements = parts.map((p) => p.replace(/\d+/, ""));
  return parts.join("") === text && text !== "" && elements.every((el) => ELEMENTS.has(el)) && new Set(elements).size === elements.length;
}

/** A molecular formula of the elements in scope (§6) with at least one carbon: the isomer list can take it. */
export const isOrganicFormula = (text: string) => isMolecular(text) && (formulaCounts(text)?.get("C") ?? 0) > 0;

/**
 * Every way to read `text` as element symbols when capital letters are ignored: "co2" → ["CO2", "Co2"].
 * Digits and bond signs stay as they are. No reading: the text has letters that fit no element.
 */
export function caseReadings(text: string, limit = 6): string[] {
  const out: string[] = [];
  const walk = (i: number, done: string) => {
    if (out.length >= limit) return;
    if (i === text.length) return void out.push(done);
    const c = text[i];
    if (!/[a-z]/i.test(c)) return walk(i + 1, done + c);
    const one = c.toUpperCase();
    const two = one + (text[i + 1] ?? "").toLowerCase();
    if (ELEMENTS.has(one)) walk(i + 1, done + one);
    if (two.length === 2 && ELEMENTS.has(two)) walk(i + 2, done + two);
  };
  walk(0, "");
  return out;
}

/** The first group of letters in formula-like text that is no element: "Xx" in "CH3Xx". */
export function unknownElement(text: string): string | null {
  if (!/^[A-Za-z0-9()=#≡–-]+$/.test(text) || !/[A-Z0-9]/.test(text)) return null;
  for (const [token] of text.matchAll(/[A-Z][a-z]*|[a-z]+/g)) if (!ELEMENTS.has(token)) return token;
  return null;
}
