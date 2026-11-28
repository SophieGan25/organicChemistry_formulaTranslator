// Plain molecular graph used by the namer, the E/Z step and the SMILES writer.
// Built from RDKit.js JSON (get_json), always in Kekulé form.
import type { MainModule as RDKitModule } from "@rdkit/rdkit";

export interface Atom {
  el: string; // element symbol
  h: number; // implicit hydrogens
  charge: number;
}
export interface Bond {
  a: number;
  b: number;
  order: 1 | 2 | 3;
  /** CIP label of a double bond with specified geometry (set by graphFromSmiles) */
  ez?: "E" | "Z";
}
export interface Graph {
  atoms: Atom[];
  bonds: Bond[];
  rings: number[][];
  aromaticAtoms: Set<number>;
  /** symmetry-aware atom ranks; equal rank = equivalent atoms */
  ranks: number[];
}

const SYMBOL: Record<number, string> = { 1: "H", 6: "C", 7: "N", 8: "O", 9: "F", 17: "Cl", 35: "Br", 53: "I" };

interface RDKitJson {
  molecules: {
    atoms: { z?: number; impHs?: number; chg?: number }[];
    bonds: { atoms: [number, number]; bo?: number }[];
    extensions?: { name: string; atomRings?: number[][]; aromaticAtoms?: number[]; cipRanks?: number[] }[];
  }[];
}

export function graphFromSmiles(rdkit: RDKitModule, smiles: string): Graph | null {
  const mol = rdkit.get_mol(smiles);
  if (!mol) return null;
  try {
    if (!mol.is_valid()) return null;
    const g = graphFromJson(JSON.parse(mol.get_json()) as RDKitJson);
    // E and Z labels need a geometry in the SMILES ('/' or '\'); the labelling is slow for large molecules
    if (!/[/\\]/.test(smiles)) return g;
    const tags =JSON.parse(mol.get_stereo_tags()) as { CIP_bonds: [number, number, string][] };
    for (const [a, b, label] of tags.CIP_bonds) {
      const bond = g.bonds.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
      if (bond && (label === "(E)" || label === "(Z)")) bond.ez = label === "(E)" ? "E" : "Z";
    }
    return g;
  } finally {
    mol.delete();
  }
}

export function graphFromJson(json: RDKitJson): Graph {
  const m = json.molecules[0];
  const ext = m.extensions?.find((e) => e.name === "rdkitRepresentation");
  const atoms = m.atoms.map((a) => {
    const z = a.z ?? 6;
    const el = SYMBOL[z] ?? `#${z}`; // elements outside the scope keep their number; the namer declines them
    return { el, h: a.impHs ?? 0, charge: a.chg ?? 0 };
  });
  const bonds = m.bonds.map((b): Bond => ({ a: b.atoms[0], b: b.atoms[1], order: (b.bo ?? 1) as 1 | 2 | 3 }));
  return {
    atoms,
    bonds,
    rings: ext?.atomRings ?? [],
    aromaticAtoms: new Set(ext?.aromaticAtoms ?? []),
    ranks: ext?.cipRanks ?? atoms.map((_, i) => i),
  };
}

export function neighbours(g: Graph, atom: number): { atom: number; bond: number }[] {
  const out: { atom: number; bond: number }[] = [];
  g.bonds.forEach((b, i) => {
    if (b.a === atom) out.push({ atom: b.b, bond: i });
    else if (b.b === atom) out.push({ atom: b.a, bond: i });
  });
  return out;
}

export function inRing(g: Graph, bond: number): boolean {
  const { a, b } = g.bonds[bond];
  return g.rings.some((r) => r.includes(a) && r.includes(b) && isRingEdge(r, a, b));
}

function isRingEdge(ring: number[], a: number, b: number): boolean {
  const i = ring.indexOf(a), j = ring.indexOf(b), n = ring.length;
  return Math.abs(i - j) === 1 || Math.abs(i - j) === n - 1;
}

/**
 * Writes SMILES from the graph by depth-first search from atom 0.
 * `dirs` gives a '/' or '\' for single bonds, read in the order the two atoms are written.
 * Also returns the writing order, which the E/Z step needs.
 */
export function toSmiles(g: Graph, dirs: Map<number, "/" | "\\"> = new Map()): string {
  return writeSmiles(g, dirs).smiles;
}

export function writingOrder(g: Graph): { parent: number[]; order: number[] } {
  const w = writeSmiles(g, new Map());
  return { parent: w.parent, order: w.order };
}

function writeSmiles(g: Graph, dirs: Map<number, "/" | "\\">) {
  const n = g.atoms.length;
  const parent = new Array<number>(n).fill(-1);
  const order: number[] = [];
  const seen = new Array<boolean>(n).fill(false);
  const closures = new Map<number, number[]>(); // atom -> ring-closure digits to write after it
  const usedEdge = new Set<number>();
  let nextDigit = 1;

  // first pass: DFS tree and ring closures
  const tree = new Map<number, { atom: number; bond: number }[]>();
  const dfs = (u: number) => {
    seen[u] = true;
    order.push(u);
    tree.set(u, []);
    for (const nb of neighbours(g, u)) {
      if (usedEdge.has(nb.bond)) continue;
      usedEdge.add(nb.bond);
      if (seen[nb.atom]) {
        // ring closure between u and an earlier atom
        // shortcut: digits are never reused, so at most 9 rings; enough for the v1 scope (§6), use %nn digits if that grows
        const d = nextDigit++;
        if (d > 9) throw new Error("too many rings for this SMILES writer");
        (closures.get(nb.atom) ?? closures.set(nb.atom, []).get(nb.atom)!).push(d * 10 + g.bonds[nb.bond].order);
        (closures.get(u) ?? closures.set(u, []).get(u)!).push(d * 10 + g.bonds[nb.bond].order);
      } else {
        parent[nb.atom] = u;
        tree.get(u)!.push(nb);
        dfs(nb.atom);
      }
    }
  };
  for (let s = 0; s < n; s++) if (!seen[s]) dfs(s);

  const bondChar = (bond: number) => {
    const o = g.bonds[bond].order;
    if (o === 2) return "=";
    if (o === 3) return "#";
    return dirs.get(bond) ?? "";
  };
  const emit = (u: number): string => {
    const { el, h, charge } = g.atoms[u];
    // charged atoms (nitro groups) need brackets with their hydrogens and charge
    let s = charge ? `[${el}${h ? `H${h > 1 ? h : ""}` : ""}${charge > 0 ? "+" : "-"}]` : el;
    for (const c of closures.get(u) ?? []) {
      const order = c % 10;
      s += (order === 2 ? "=" : order === 3 ? "#" : "") + String(Math.floor(c / 10));
    }
    const kids = tree.get(u)!;
    kids.forEach((k, i) => {
      const part = bondChar(k.bond) + emit(k.atom);
      s += i < kids.length - 1 ? `(${part})` : part;
    });
    return s;
  };
  const roots = order.filter((a) => parent[a] === -1);
  return { smiles: roots.map(emit).join("."), parent, order };
}
