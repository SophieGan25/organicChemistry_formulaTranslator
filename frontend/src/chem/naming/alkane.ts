// Rule-based IUPAC namer, slice 1: acyclic alkanes with unbranched alkyl substituents.
// It records every decision as a step; the steps become the Explanation panel (§4.5).
// The result is a structured name (§4.8), rendered per language in names/render.ts.
import { neighbours, type Graph } from "../graph";
import { alkyl, MAX_CHAIN, MULTIPLIERS } from "../names/tables";

export interface Substituent {
  carbons: number;
  locant: number;
  /** atoms of the group, nearest to the chain first */
  atoms: number[];
}

export interface StructuredName {
  /** parent chain atoms in numbering order: atoms[0] is C1 */
  parent: { carbons: number; atoms: number[] };
  /** in citation order: alphabetical by group name, then by locant */
  substituents: Substituent[];
}

export type Step =
  | { id: "parent-chain"; atoms: number[]; carbons: number; choices: number }
  | { id: "numbering"; atoms: number[]; locants: number[]; otherDirection: number[] | null }
  | { id: "substituents"; items: Substituent[] }
  | { id: "multipliers"; groups: { carbons: number; count: number }[] }
  | { id: "alphabetical"; order: number[] }
  | { id: "assemble" };

export type NotNamed = "not-an-alkane" | "ring" | "branched-substituent" | "chain-too-long";

export type NamingResult = { ok: true; name: StructuredName; steps: Step[] } | { ok: false; reason: NotNamed };

interface Candidate {
  chain: number[];
  subs: (Substituent & { branched: boolean })[];
}

export function nameAlkane(g: Graph): NamingResult {
  if (g.atoms.some((a) => a.el !== "C") || g.bonds.some((b) => b.order !== 1)) return { ok: false, reason: "not-an-alkane" };
  if (g.rings.length) return { ok: false, reason: "ring" };
  if (g.bonds.length !== g.atoms.length - 1) return { ok: false, reason: "not-an-alkane" }; // several molecules

  // Rule 1: the parent chain is the longest chain. Every direction of every longest chain is a candidate.
  const chains = longestChains(g);
  if (chains[0].length > MAX_CHAIN) return { ok: false, reason: "chain-too-long" };
  const candidates = chains.map((chain) => ({ chain, subs: substituentsOf(g, chain) }));

  // Rule 2: among equal chains, the one with more substituents. Rule 3: lowest locants at the
  // first point of difference. Rule 4: lowest locant to the group cited first (alphabetical order).
  // A simple sort, because the list is short (two directions per longest chain).
  const best = candidates.reduce((a, b) => (compare(a, b) <= 0 ? a : b));
  if (best.subs.some((s) => s.branched)) return { ok: false, reason: "branched-substituent" };

  const cited = citationOrder(best.subs);
  const reverse = candidates.find((c) => c.chain.length > 1 && c.chain.every((x, i) => x === best.chain[best.chain.length - 1 - i]));
  const steps: Step[] = [
    {
      id: "parent-chain",
      atoms: best.chain,
      carbons: best.chain.length,
      choices: new Set(chains.map((c) => [...c].sort((x, y) => x - y).join())).size,
    },
  ];
  if (cited.length) {
    const locants = best.subs.map((s) => s.locant).sort((x, y) => x - y);
    const other = reverse ? reverse.subs.map((s) => s.locant).sort((x, y) => x - y) : null;
    steps.push({ id: "numbering", atoms: best.chain, locants, otherDirection: other && other.join() !== locants.join() ? other : null });
    steps.push({ id: "substituents", items: cited });
    const groups = groupBySize(cited);
    if (groups.some((gr) => gr.count > 1)) steps.push({ id: "multipliers", groups });
    if (groups.length > 1) steps.push({ id: "alphabetical", order: groups.map((gr) => gr.carbons) });
  }
  steps.push({ id: "assemble" });

  return {
    ok: true,
    name: { parent: { carbons: best.chain.length, atoms: best.chain }, substituents: cited.map(({ carbons, locant, atoms }) => ({ carbons, locant, atoms })) },
    steps,
  };
}

/** Groups of identical substituents, in citation order */
export function groupBySize(cited: Substituent[]): { carbons: number; count: number; locants: number[] }[] {
  const groups: { carbons: number; count: number; locants: number[] }[] = [];
  for (const s of cited) {
    const last = groups[groups.length - 1];
    if (last?.carbons === s.carbons) {
      last.count++;
      last.locants.push(s.locant);
    } else groups.push({ carbons: s.carbons, count: 1, locants: [s.locant] });
  }
  if (groups.some((gr) => gr.count >= MULTIPLIERS.length)) throw new Error("more identical substituents than the multiplier table covers");
  return groups;
}

function citationOrder<T extends Substituent>(subs: T[]): T[] {
  return [...subs].sort((a, b) => alkyl(a.carbons).localeCompare(alkyl(b.carbons), "en") || a.locant - b.locant);
}

function compare(a: Candidate, b: Candidate): number {
  if (a.subs.length !== b.subs.length) return b.subs.length - a.subs.length;
  const byLocant = (c: Candidate) => c.subs.map((s) => s.locant).sort((x, y) => x - y);
  const byCitation = (c: Candidate) => citationOrder(c.subs).map((s) => s.locant);
  return lexical(byLocant(a), byLocant(b)) || lexical(byCitation(a), byCitation(b));
}

function lexical(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Every longest path between two chain ends, in both directions. */
function longestChains(g: Graph): number[][] {
  if (g.atoms.length === 1) return [[0]];
  const ends = g.atoms.map((_, i) => i).filter((i) => neighbours(g, i).length === 1);
  let best: number[][] = [];
  const walk = (path: number[]) => {
    const here = path[path.length - 1];
    const next = neighbours(g, here).filter((n) => n.atom !== path[path.length - 2]);
    if (!next.length) {
      if (!best.length || path.length > best[0].length) best = [[...path]];
      else if (path.length === best[0].length) best.push([...path]);
      return;
    }
    for (const n of next) {
      path.push(n.atom);
      walk(path);
      path.pop();
    }
  };
  for (const e of ends) walk([e]);
  return best;
}

function substituentsOf(g: Graph, chain: number[]): Candidate["subs"] {
  const onChain = new Set(chain);
  const subs: Candidate["subs"] = [];
  chain.forEach((atom, i) => {
    for (const n of neighbours(g, atom)) {
      if (onChain.has(n.atom)) continue;
      const atoms: number[] = [];
      let branched = false;
      const collect = (x: number, from: number) => {
        atoms.push(x);
        const next = neighbours(g, x).filter((m) => m.atom !== from);
        if (next.length > 1) branched = true;
        for (const m of next) collect(m.atom, x);
      };
      collect(n.atom, atom);
      subs.push({ carbons: atoms.length, locant: i + 1, atoms, branched });
    }
  });
  return subs;
}
