// Adds the E and Z forms of every stereogenic C=C to a structure.
// Surge outputs constitution only; this writes each form as SMILES with '/' and '\' bonds.
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { canonicalSmiles } from "../rdkit";
import { graphFromSmiles, inRing, neighbours, toSmiles, writingOrder, type Graph } from "../graph";

interface StereoBond {
  /** single bond A–X (X = reference neighbour of A), A written before B */
  refA: number;
  /** +1 if X is written before A, -1 if after */
  fA: 1 | -1;
  /** single bond B–Y, Y written after B */
  refB: number;
}

/** Double bonds that have two forms: not in a ring, and each end carries two different groups. */
export function stereoBonds(g: Graph): StereoBond[] {
  const { parent } = writingOrder(g);
  const out: StereoBond[] = [];
  g.bonds.forEach((bond, i) => {
    // shortcut: ring C=C never gets E/Z; true for rings up to 7, cyclooctene and larger would need it
    if (bond.order !== 2 || inRing(g, i)) return;
    // A is the end written first; in a DFS tree the double bond joins parent and child
    const [A, B] = parent[bond.b] === bond.a ? [bond.a, bond.b] : [bond.b, bond.a];
    const others = (x: number, not: number) => neighbours(g, x).filter((n) => n.atom !== not);
    const nA = others(A, B), nB = others(B, A);
    if (!twoDifferent(g, A, nA) || !twoDifferent(g, B, nB)) return;
    const singleA = nA.filter((n) => g.bonds[n.bond].order === 1);
    const singleB = nB.filter((n) => g.bonds[n.bond].order === 1);
    if (!singleA.length || !singleB.length) return;
    const xParent = singleA.find((n) => n.atom === parent[A]);
    const x = xParent ?? singleA[0];
    out.push({ refA: x.bond, fA: xParent ? 1 : -1, refB: singleB[0].bond });
  });
  return out;
}

function twoDifferent(g: Graph, atom: number, nbs: { atom: number }[]): boolean {
  const groups = nbs.length + g.atoms[atom].h;
  if (groups !== 2 || nbs.length === 0) return false; // =CH2 (two H), or a cumulene centre
  if (nbs.length === 1) return true; // one group and one H
  return g.ranks[nbs[0].atom] !== g.ranks[nbs[1].atom];
}

/**
 * Every E/Z form of `smiles`, as canonical isomeric SMILES, at most `limit`.
 * A structure without stereogenic double bonds is returned unchanged.
 */
export function withEZForms(rdkit: RDKitModule, smiles: string, limit: number): string[] {
  // no double bond, no E/Z: the common case for large alkanes, so keep it cheap
  if (!smiles.includes("=")) return [canonicalSmiles(rdkit, smiles) ?? smiles];
  const g = graphFromSmiles(rdkit, smiles);
  if (!g) return [];
  const sb = stereoBonds(g);
  if (!sb.length) return [canonicalSmiles(rdkit, smiles) ?? smiles];
  const forms = new Set<string>();
  for (let mask = 0; mask < 1 << sb.length && forms.size < limit; mask++) {
    const dirs = solveDirections(sb, mask);
    if (!dirs) continue;
    const c = canonicalSmiles(rdkit, toSmiles(g, dirs));
    if (c) forms.add(c);
  }
  return [...forms];
}

/**
 * Picks '/' or '\' for each reference bond so that double bond k is trans when bit k of mask is 1.
 * Trans ⇔ v(refA)·fA = v(refB). Bonds shared by two double bonds (dienes) are solved together.
 */
function solveDirections(sb: StereoBond[], mask: number): Map<number, "/" | "\\"> | null {
  // edges: v(u) · v(w) = p
  const edges = new Map<number, { to: number; p: 1 | -1 }[]>();
  const add = (u: number, w: number, p: 1 | -1) => {
    (edges.get(u) ?? edges.set(u, []).get(u)!).push({ to: w, p });
    (edges.get(w) ?? edges.set(w, []).get(w)!).push({ to: u, p });
  };
  sb.forEach((s, k) => {
    const trans = (mask >> k) & 1 ? 1 : -1;
    add(s.refA, s.refB, (trans * s.fA) as 1 | -1);
  });
  const value = new Map<number, 1 | -1>();
  for (const start of edges.keys()) {
    if (value.has(start)) continue;
    value.set(start, 1);
    const queue = [start];
    while (queue.length) {
      const u = queue.shift()!;
      for (const { to, p } of edges.get(u)!) {
        const want = (value.get(u)! * p) as 1 | -1;
        if (!value.has(to)) {
          value.set(to, want);
          queue.push(to);
        } else if (value.get(to) !== want) return null; // contradiction: this combination cannot be written
      }
    }
  }
  return new Map([...value].map(([b, v]) => [b, v === 1 ? "/" : "\\"]));
}
