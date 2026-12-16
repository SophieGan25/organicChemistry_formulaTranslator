// Hydrocarbon Analysis (§4.6): type, saturation, bond inventory, carbon count and general formula.
// It works on the structure alone, so it also covers structures the namer declines.
import { neighbours, type Graph } from "../graph";
import { HALOGENS } from "../names/tables";
import { elementCounts, molecularFormula } from "../parsers/formula";

/** What the carbon skeleton is, by its bonds and rings. "enyne": double and triple bonds together. */
export type Skeleton = "alkane" | "cycloalkane" | "alkene" | "cycloalkene" | "alkyne" | "cycloalkyne" | "enyne" | "arene";
/** Groups with atoms other than carbon and hydrogen, the highest-ranking class first. */
export type ChemClass = "heterocycle" | "acid" | "ester" | "amide" | "nitrile" | "aldehyde" | "ketone" | "alcohol" | "phenol" | "amine" | "ether" | "halo" | "nitro";
export const CLASS_ORDER: ChemClass[] = ["heterocycle", "acid", "ester", "amide", "nitrile", "aldehyde", "ketone", "alcohol", "phenol", "amine", "ether", "halo", "nitro"];
export type GeneralFormula = "CnH2n+2" | "CnH2n" | "CnH2n-2" | "CnH2n-6";

export interface Analysis {
  formula: string;
  counts: Map<string, number>;
  skeleton: Skeleton;
  /** empty for a hydrocarbon */
  classes: ChemClass[];
  doubleCC: number;
  tripleCC: number;
  rings: number;
  aromaticRings: number;
  /** degree of unsaturation: double bonds and rings together, a triple bond counts 2 */
  dbe: number;
  carbons: number;
  halogens: number;
  nitrogens: number;
  /** the hydrocarbon series the formula fits, with each halogen counted as a hydrogen */
  general: GeneralFormula | null;
}

/** DBE = (2C + 2 + N − H − X) / 2. Also used for a formula alone, above the isomer list (§4.4). */
export function degreeOfUnsaturation(counts: Map<string, number>): number {
  const n = (el: string) => counts.get(el) ?? 0;
  const halogens = Object.keys(HALOGENS).reduce((sum, el) => sum + n(el), 0);
  return (2 * n("C") + 2 + n("N") - n("H") - halogens) / 2;
}

export function analyse(g: Graph): Analysis {
  const counts = elementCounts(g);
  const n = (el: string) => counts.get(el) ?? 0;
  const isC = (a: number) => g.atoms[a].el === "C";
  const plain = g.bonds.filter((b) => isC(b.a) && isC(b.b) && !(g.aromaticAtoms.has(b.a) && g.aromaticAtoms.has(b.b)));
  const doubleCC = plain.filter((b) => b.order === 2).length;
  const tripleCC = plain.filter((b) => b.order === 3).length;
  const aromaticRings = g.rings.filter((r) => r.every((a) => g.aromaticAtoms.has(a))).length;
  const rings = g.rings.length;
  const cyclic = rings > aromaticRings;

  const skeleton: Skeleton = aromaticRings
    ? "arene"
    : doubleCC && tripleCC
      ? "enyne"
      : tripleCC
        ? cyclic ? "cycloalkyne" : "alkyne"
        : doubleCC
          ? cyclic ? "cycloalkene" : "alkene"
          : cyclic ? "cycloalkane" : "alkane";

  const found = new Set<ChemClass>();
  const ringAtoms = new Set(g.rings.flat());
  /** is this carbon a C=O carbon? */
  const carbonyl = (c: number) => neighbours(g, c).some((x) => g.atoms[x.atom].el === "O" && g.bonds[x.bond].order === 2);
  g.atoms.forEach((atom, i) => {
    const nb = neighbours(g, i);
    // an oxygen or nitrogen atom in a ring makes a heterocycle, not an ether or an amine
    if (ringAtoms.has(i) && !isC(i)) found.add("heterocycle");
    else if (atom.el in HALOGENS) found.add("halo");
    else if (atom.el === "N") found.add(atom.charge ? "nitro" : nb.some((x) => g.bonds[x.bond].order === 3) ? "nitrile" : nb.some((x) => isC(x.atom) && carbonyl(x.atom)) ? "amide" : "amine");
    else if (atom.el === "O" && !atom.charge && nb.length && nb.every((x) => isC(x.atom))) {
      const single = g.bonds[nb[0].bond].order === 1;
      if (!single) {
        // C=O: acid and ester are found from their single-bonded oxygen
        const c = nb[0].atom;
        const hetero = neighbours(g, c).some((x) => x.atom !== i && !isC(x.atom));
        if (!hetero) found.add(atom.h === 0 && g.atoms[c].h > 0 ? "aldehyde" : "ketone");
      } else if (atom.h === 1) found.add(carbonyl(nb[0].atom) ? "acid" : g.aromaticAtoms.has(nb[0].atom) ? "phenol" : "alcohol");
      else found.add(nb.some((x) => carbonyl(x.atom)) ? "ester" : "ether");
    }
  });
  const halogens = Object.keys(HALOGENS).reduce((sum, el) => sum + n(el), 0);
  const series: Record<number, GeneralFormula> = { 2: "CnH2n+2", 0: "CnH2n", [-2]: "CnH2n-2", [-6]: "CnH2n-6" };
  return {
    formula: molecularFormula(g),
    counts,
    skeleton,
    classes: CLASS_ORDER.filter((c) => found.has(c)),
    doubleCC,
    tripleCC,
    rings,
    aromaticRings,
    dbe: degreeOfUnsaturation(counts),
    carbons: n("C"),
    halogens,
    nitrogens: n("N"),
    general: n("N") ? null : (series[n("H") + halogens - 2 * n("C")] ?? null),
  };
}

/** The group a structure is listed under (§4.4): its highest class, or its skeleton for a hydrocarbon. */
export type Family = Skeleton | ChemClass | "other";
export const FAMILY_ORDER: Family[] = [
  ...(["alkane", "cycloalkane", "alkene", "cycloalkene", "alkyne", "cycloalkyne", "enyne", "arene"] as const),
  ...(["halo", "nitro", "alcohol", "phenol", "ether", "aldehyde", "ketone", "acid", "ester", "amide", "nitrile", "amine", "heterocycle", "other"] as const),
];
export const family = (a: Analysis, named: boolean): Family => (named ? (a.classes[0] ?? a.skeleton) : "other");

/** –CH3, –C2H5, –CH2Cl, –NHCH3: the atoms of a side group as a formula. `onN`: the groups on its nitrogen, for an amino group */
export function groupFormula(g: Graph, atoms: number[], onN?: number[][]): string {
  if (onN) {
    const parts = onN.map((own) => groupFormula(g, own));
    if (parts.length === 1) return `NH${parts[0]}`;
    return parts[0] === parts[1] ? `N(${parts[0]})2` : `N(${parts[0]})(${parts[1]})`;
  }
  const part: Graph = { ...g, atoms: atoms.map((a) => g.atoms[a]) };
  return molecularFormula(part);
}
