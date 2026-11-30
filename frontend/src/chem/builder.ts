// The model of the Structure Builder (§4.2.1): a parent, a bond order for each carbon–carbon bond, and side groups.
// The valence check runs before a choice is made: `…Blocked` says which carbon atom would have more than 4 bonds.
import type { Lang } from "./names/tables";

export type ParentKind = "chain" | "ring" | "benzene";
export type Order = 1 | 2 | 3;

export const GROUPS = [
  { id: "methyl", smiles: "C", en: "methyl", de: "Methyl" },
  { id: "ethyl", smiles: "CC", en: "ethyl", de: "Ethyl" },
  { id: "propyl", smiles: "CCC", en: "propyl", de: "Propyl" },
  { id: "isopropyl", smiles: "C(C)C", en: "isopropyl (1-methylethyl)", de: "Isopropyl (1-Methylethyl)" },
  { id: "butyl", smiles: "CCCC", en: "butyl", de: "Butyl" },
  { id: "tert-butyl", smiles: "C(C)(C)C", en: "tert-butyl (1,1-dimethylethyl)", de: "tert-Butyl (1,1-Dimethylethyl)" },
  { id: "ethenyl", smiles: "C=C", en: "ethenyl", de: "Ethenyl" },
  { id: "cyclohexyl", smiles: "C2CCCCC2", en: "cyclohexyl", de: "Cyclohexyl" },
  { id: "phenyl", smiles: "c2ccccc2", en: "phenyl", de: "Phenyl" },
  { id: "fluoro", smiles: "F", en: "fluoro", de: "Fluor" },
  { id: "chloro", smiles: "Cl", en: "chloro", de: "Chlor" },
  { id: "bromo", smiles: "Br", en: "bromo", de: "Brom" },
  { id: "iodo", smiles: "I", en: "iodo", de: "Iod" },
  { id: "nitro", smiles: "[N+](=O)[O-]", en: "nitro", de: "Nitro" },
  { id: "hydroxy", smiles: "O", en: "hydroxy (–OH)", de: "Hydroxy (–OH)" },
] as const satisfies readonly ({ id: string; smiles: string } & Record<Lang, string>)[];
export type GroupId = (typeof GROUPS)[number]["id"];

export interface Design {
  kind: ParentKind;
  /** number of carbon atoms of the parent */
  n: number;
  /** chain: orders[k] is the bond between carbon k+1 and carbon k+2. Ring: the same, and the last one closes the ring. Benzene: none. */
  orders: Order[];
  /** `at`: the locant of the carbon that carries the group */
  groups: { id: GroupId; at: number }[];
}
/** how many carbon atoms each parent may have (§4.2.1) */
export const LIMITS: Record<ParentKind, [min: number, max: number]> = { chain: [1, 20], ring: [3, 8], benzene: [6, 6] };

const bondCount = (kind: ParentKind, n: number) => (kind === "chain" ? n - 1 : kind === "ring" ? n : 0);
export const newDesign = (kind: ParentKind, n = kind === "chain" ? 4 : 6): Design => ({ kind, n, orders: Array<Order>(bondCount(kind, n)).fill(1), groups: [] });

/** the locants of the two carbon atoms of bond k */
export const bondEnds = (d: Design, k: number): [number, number] => [k + 1, d.kind === "ring" && k === d.n - 1 ? 1 : k + 2];

/** the bonds of carbon `c`: benzene ring atoms have three bonds in the ring */
export function bondsUsed(d: Design, c: number): number {
  const ring = d.kind === "benzene" ? 3 : d.orders.reduce<number>((sum, order, k) => sum + (bondEnds(d, k).includes(c) ? order : 0), 0);
  return ring + d.groups.filter((g) => g.at === c).length;
}

/** The carbon atom that would break the rule "a carbon atom can form only 4 bonds", and its number of bonds. */
export interface Blocked {
  carbon: number;
  bonds: number;
}
const over = (carbon: number, bonds: number): Blocked | null => (bonds > 4 ? { carbon, bonds } : null);

/** Setting bond k to `order` */
export function bondBlocked(d: Design, k: number, order: Order): Blocked | null {
  for (const c of bondEnds(d, k)) {
    const blocked = over(c, bondsUsed(d, c) - d.orders[k] + order);
    if (blocked) return blocked;
  }
  return null;
}
/** Putting a group on carbon `c`. `moving`: the index of a group that moves there from another carbon. */
export function groupBlocked(d: Design, c: number, moving = -1): Blocked | null {
  return d.groups[moving]?.at === c ? null : over(c, bondsUsed(d, c) + 1);
}
/** Making a chain one carbon longer: the new carbon binds to the last one. A ring always has room. */
export const growBlocked = (d: Design): Blocked | null => (d.kind === "chain" ? over(d.n, bondsUsed(d, d.n) + 1) : null);

/** The same design with n carbon atoms. New bonds are single bonds; groups on carbons that are gone are dropped. */
export function resize(d: Design, n: number): Design {
  const kept = d.orders.slice(0, Math.min(d.n, n) - 1);
  const orders = [...kept, ...Array<Order>(Math.max(0, bondCount(d.kind, n) - kept.length)).fill(1)];
  return { ...d, n, orders, groups: d.groups.filter((g) => g.at <= n) };
}

const SYMBOL = ["", "", "=", "#"];
const atomCount = (smiles: string) => (smiles.match(/Cl|Br|\[[^\]]+\]|[A-Za-z]/g) ?? []).length;

/** The design as SMILES. `atoms[c - 1]`: the number of carbon c among the atoms of the SMILES. */
export function designSmiles(d: Design): { smiles: string; atoms: number[] } {
  let smiles = "";
  let count = 0;
  const atoms: number[] = [];
  for (let c = 1; c <= d.n; c++) {
    atoms.push(count);
    if (d.kind === "benzene") smiles += c === 1 || c === d.n ? "c1" : "c";
    else {
      smiles += (c > 1 ? SYMBOL[d.orders[c - 2]] : "") + "C";
      if (d.kind === "ring") smiles += c === 1 ? "1" : c === d.n ? `${SYMBOL[d.orders[d.n - 1]]}1` : "";
    }
    count++;
    for (const g of d.groups.filter((x) => x.at === c)) {
      const fragment = GROUPS.find((x) => x.id === g.id)!.smiles;
      smiles += `(${fragment})`;
      count += atomCount(fragment);
    }
  }
  return { smiles, atoms };
}
