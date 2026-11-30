// Reads a systematic name as a structure (§7.2): English or German, current style (but-2-ene) or older style (2-butene).
// The grammar uses the tables of the renderers, so every name the app writes, it also reads.
// A name need not be the preferred one: "2-ethylpropane" is read and then shown with its right name.
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { graphFromSmiles, toSmiles, writingOrder, type Bond, type Graph } from "../graph";
import { withEZForms } from "../isomers/ez";
import { nameStructure } from "../naming/namer";
import { canonicalSmiles } from "../rdkit";
import { COMPLEX_MULTIPLIERS, HALOGENS, MULTIPLIERS, SIMPLE_PREFIX, STEMS, type SimplePrefix } from "./tables";

/** `locants` are missing where the name gives none: "dichloroethane" */
export interface PFeature {
  locants?: number[];
  count: number;
}
export interface PGroup extends PFeature {
  simple?: SimplePrefix;
  node?: PNode;
}
export interface PNode {
  kind: "chain" | "ring" | "benzene";
  /** number of carbons */
  n: number;
  /** a side group binds to its parent through the atom with this locant */
  attach: number;
  double?: PFeature;
  triple?: PFeature;
  ol?: PFeature;
  groups: PGroup[];
}
export interface ParsedName {
  node: PNode;
  stereo: { locant?: number; ez: "E" | "Z" }[];
  /** o-, m- or p-: the position of the second group on a benzene ring */
  position?: 2 | 3 | 4;
}

// Group names that are not built from a stem. They are rewritten to the systematic name the app uses.
const RETAINED_GROUPS: [RegExp, string][] = [
  [/tert\.?-?butyl/g, "(1,1-dimethylethyl)"],
  [/sec\.?-?butyl/g, "(1-methylpropyl)"],
  [/isobutyl/g, "(2-methylpropyl)"],
  [/isopropyl/g, "(1-methylethyl)"],
  [/isopentyl|isoamyl/g, "(3-methylbutyl)"],
  [/neopentyl/g, "(2,2-dimethylpropyl)"],
  [/vinyl/g, "ethenyl"],
  [/allyl/g, "(prop-2-enyl)"],
  [/benzyl/g, "(phenylmethyl)"],
];
const alkyl = (n: number, extra: Partial<PNode> = {}): PGroup => ({ locants: [1], count: 1, node: { kind: "chain", n, attach: 1, groups: [], ...extra } });
/** Benzene with one group that has a name of its own. The group sits on carbon 1. */
const RETAINED_PARENTS: [string, PGroup][] = [
  ["toluene", alkyl(1)],
  ["toluol", alkyl(1)],
  ["styrene", alkyl(2, { double: { locants: [1], count: 1 } })],
  ["styrol", alkyl(2, { double: { locants: [1], count: 1 } })],
  ["cumene", alkyl(2, { groups: [alkyl(1)] })],
  ["cumol", alkyl(2, { groups: [alkyl(1)] })],
];
const SIMPLE = Object.entries(SIMPLE_PREFIX).flatMap(([key, words]) => [...new Set(Object.values(words))].map((word) => [word, key as SimplePrefix] as const));

type R<T> = [T, number][];

/** Every way the grammar reads the text, the plainest reading first. An empty list: this is no name the app knows. */
export function parseName(input: string): ParsedName[] {
  let s = input.trim().toLowerCase().replace(/\s+/g, "").replace(/[[{]/g, "(").replace(/[\]}]/g, ")").replace(/[‐‑–—]/g, "-");
  const stereo: ParsedName["stereo"] = [];
  const labels = /^\((\d*[ez](?:,\d*[ez])*)\)-?/.exec(s);
  if (labels) {
    for (const part of labels[1].split(","))
      stereo.push({ locant: part.length > 1 ? Number(part.slice(0, -1)) : undefined, ez: part.at(-1)!.toUpperCase() as "E" | "Z" });
    s = s.slice(labels[0].length);
  }
  let position: ParsedName["position"];
  const prefix = /^(ortho|meta|para|o|m|p)-/.exec(s);
  if (prefix) {
    position = ({ o: 2, m: 3, p: 4 } as const)[prefix[1][0] as "o" | "m" | "p"];
    s = s.slice(prefix[0].length);
  }
  s = s.replace(/^n-/, ""); // n-butane: the unbranched chain, which is what the plain name means
  for (const [from, to] of RETAINED_GROUPS) s = s.replace(from, to);
  if (!s || /[^a-z0-9,()-]/.test(s)) return [];

  const lits = (i: number, words: readonly string[]) => words.filter((w) => s.startsWith(w, i)).map((w) => i + w.length);
  const hyphen = (i: number) => (s[i] === "-" ? i + 1 : i);
  /** Locants at position i, with and without: [[2, 3], next] and [undefined, i] */
  const locants = (i: number): [number[] | undefined, number][] => {
    const m = /^(\d+(?:,\d+)*)-?/.exec(s.slice(i, i + 80));
    return m ? [[m[1].split(",").map(Number), i + m[0].length], [undefined, i]] : [[undefined, i]];
  };
  /** `elided`: tetrol, not tetraol */
  const multiplier = (i: number, complex: boolean, elided = false): R<number> => {
    const out: R<number> = [[1, i]];
    for (const table of complex ? [MULTIPLIERS, COMPLEX_MULTIPLIERS] : [MULTIPLIERS])
      table.forEach((word, n) => {
        if (word && s.startsWith(word, i)) out.push([n, i + word.length]);
        else if (word && elided && word.endsWith("a") && s.startsWith(word.slice(0, -1), i)) out.push([n, i + word.length - 1]);
      });
    return out;
  };
  /** -2-ene, -1,3-diene, ene */
  const feature = (i: number, words: readonly string[], elided = false): R<PFeature> => {
    const out: R<PFeature> = [];
    for (const [locs, a] of locants(hyphen(i)))
      for (const [count, b] of multiplier(a, false, elided))
        for (const c of lits(b, words)) if (!locs || locs.length === count) out.push([{ locants: locs, count }, c]);
    return out;
  };
  /** cyclo? + stem + the endings for single, double and triple bonds. `ended`: such an ending was read. */
  const core = (i: number): R<{ node: PNode; ended: boolean }> => {
    const out: R<{ node: PNode; ended: boolean }> = [];
    for (const ring of s.startsWith("cyclo", i) ? [false, true] : [false]) {
      const j = ring ? i + 5 : i;
      STEMS.forEach((stem, n) => {
        if (!stem || !s.startsWith(stem, j) || (ring && n < 3)) return;
        const base: PNode = { kind: ring ? "ring" : "chain", n, attach: 1, groups: [] };
        const k = j + stem.length;
        out.push([{ node: base, ended: false }, k]);
        // buta-1,3-diene: an "a" after the stem
        for (const a of s[k] === "a" ? [k, k + 1] : [k]) {
          for (const e of lits(a, ["ane", "an"])) out.push([{ node: base, ended: true }, e]);
          for (const [double, e] of feature(a, ["ene", "en"])) {
            out.push([{ node: { ...base, double }, ended: true }, e]);
            for (const [triple, f] of feature(e, ["yne", "yn", "in"])) out.push([{ node: { ...base, double, triple }, ended: true }, f]);
          }
          for (const [triple, e] of feature(a, ["yne", "yn", "in"])) out.push([{ node: { ...base, triple }, ended: true }, e]);
        }
      });
    }
    return out;
  };
  /** Older style: the locants in front of the stem belong to the first ending without locants (2-butene, 2-propenyl). */
  const withFront = (node: PNode, front: number[] | undefined): PNode | null => {
    if (!front) return node;
    const key = (["double", "triple", "ol"] as const).find((f) => node[f] && !node[f].locants);
    return key && node[key]!.count === front.length ? { ...node, [key]: { ...node[key], locants: front } } : null;
  };
  const benzene = (extra: Partial<PNode> = {}): PNode => ({ kind: "benzene", n: 6, attach: 1, groups: [], ...extra });
  const parent = (i: number): R<PNode> => {
    const out: R<PNode> = [];
    // older style: the locants of the first ending stand in front of the stem (2-butene, 1,2-ethanediol)
    for (const [front, j] of locants(hyphen(i))) {
      const cores: R<PNode> = core(j).filter(([c]) => c.ended).map(([c, k]) => [c.node, k]);
      for (const k of lits(j, ["benzene", "benzen", "benzol"])) cores.push([benzene(), k]);
      const all: R<PNode> = [];
      for (const [node, k] of cores) {
        all.push([node, k]);
        for (const [ol, e] of feature(k, ["ol"], true)) all.push([{ ...node, ol }, e]);
      }
      for (const k of lits(j, ["phenol"])) all.push([benzene({ ol: { locants: [1], count: 1 } }), k]);
      for (const [word, group] of RETAINED_PARENTS) for (const k of lits(j, [word])) all.push([benzene({ groups: [group] }), k]);
      for (const [node, k] of all) {
        const whole = withFront(node, front);
        if (whole) out.push([whole, k]);
      }
    }
    return out;
  };
  const carbonGroup = (i: number): R<PNode> => {
    const out: R<PNode> = lits(i, ["phenyl"]).map((k) => [benzene(), k]);
    for (const [front, j] of locants(i))
      for (const [{ node: bare }, k] of core(j)) {
        const node = withFront(bare, front);
        if (!node) continue;
        for (const e of lits(k, ["yl"])) out.push([node, e]);
        // propan-2-yl: the group binds through carbon 2
        for (const [at, a] of locants(hyphen(k))) if (at?.length === 1) for (const e of lits(a, ["yl"])) out.push([{ ...node, attach: at[0] }, e]);
      }
    return out;
  };
  const group = (i: number): R<Pick<PGroup, "simple" | "node">> => {
    const out: R<Pick<PGroup, "simple" | "node">> = [];
    for (const [word, simple] of SIMPLE) for (const k of lits(i, [word])) out.push([{ simple }, k]);
    for (const [node, k] of carbonGroup(i)) out.push([{ node }, k]);
    if (s[i] === "(")
      for (const [groups, k] of substituents(i + 1))
        for (const [node, e] of carbonGroup(k)) if (s[e] === ")") out.push([{ node: { ...node, groups } }, e + 1]);
    return out;
  };
  const memo = new Map<number, R<PGroup[]>>();
  const substituents = (i: number): R<PGroup[]> => {
    let out = memo.get(i);
    if (out) return out;
    memo.set(i, (out = [[[], i]]));
    for (const [locs, a] of locants(hyphen(i)))
      for (const [count, b] of multiplier(a, true))
        for (const [g, c] of group(b))
          if (!locs || locs.length === count)
            for (const [rest, e] of substituents(hyphen(c))) out.push([[{ locants: locs, count, ...g }, ...rest], e]);
    return out;
  };

  const found = new Map<string, PNode>();
  for (const [groups, k] of substituents(0))
    for (const [node, e] of parent(k))
      if (e === s.length) {
        const whole = { ...node, groups: [...node.groups, ...groups] };
        found.set(JSON.stringify(whole), whole);
      }
  // "tetradecylbenzene" is one C14 group rather than four decyl groups: the reading with the fewest groups comes first
  const size = (node: PNode) => node.groups.reduce((sum, g) => sum + g.count, 0);
  return [...found.values()].sort((a, b) => size(a) - size(b)).map((node) => ({ node, stereo, position }));
}

// ---- from the parsed name to structures -----------------------------------------------------------

const VALENCE: Record<string, number> = { C: 4, N: 3, O: 2, F: 1, Cl: 1, Br: 1, I: 1 };
const ELEMENT_OF = Object.fromEntries(Object.entries(HALOGENS).map(([el, prefix]) => [prefix, el]));

class Mol {
  el: string[] = [];
  charge: number[] = [];
  bonds: Bond[] = [];
  add(el: string, charge = 0) {
    this.el.push(el);
    this.charge.push(charge);
    return this.el.length - 1;
  }
  free(a: number) {
    return VALENCE[this.el[a]] + this.charge[a] - this.bonds.reduce((sum, b) => sum + (b.a === a || b.b === a ? b.order : 0), 0);
  }
  /** false: one of the atoms has no bond left for it (§4.2.1: a carbon atom can form only 4 bonds) */
  bond(a: number, b: number, order: 1 | 2 | 3 = 1) {
    if (this.free(a) < order || this.free(b) < order) return false;
    this.bonds.push({ a, b, order });
    return true;
  }
  raise(bond: number, order: 2 | 3) {
    const b = this.bonds[bond];
    if (b.order !== 1 || this.free(b.a) < order - 1 || this.free(b.b) < order - 1) return false;
    b.order = order;
    return true;
  }
  clone() {
    const m = new Mol();
    m.el = [...this.el];
    m.charge = [...this.charge];
    m.bonds = this.bonds.map((b) => ({ ...b }));
    return m;
  }
  graph(): Graph {
    return { atoms: this.el.map((el, a) => ({ el, h: this.free(a), charge: this.charge[a] })), bonds: this.bonds, rings: [], aromaticAtoms: new Set(), ranks: [] };
  }
}

/** The positions a name gives, or every choice of positions where it gives none. `repeat`: two groups may share a carbon. */
function* picks(f: PFeature | undefined, max: number, repeat: boolean): Generator<number[]> {
  if (!f) yield [];
  else if (f.locants) {
    if (f.locants.every((l) => l >= 1 && l <= max)) yield f.locants;
  } else {
    const walk = function* (from: number, left: number): Generator<number[]> {
      if (!left) yield [];
      else for (let l = from; l <= max; l++) for (const rest of walk(repeat ? l : l + 1, left - 1)) yield [l, ...rest];
    };
    yield* walk(1, f.count);
  }
}

/** Builds `node` into a copy of `mol`, bound to atom `to` (-1: nothing). Yields every structure the name allows. */
function* build(mol: Mol, node: PNode, to: number): Generator<{ mol: Mol; atoms: number[] }> {
  const m0 = mol.clone();
  const atoms = Array.from({ length: node.n }, () => m0.add("C"));
  const bonds = node.kind === "chain" ? node.n - 1 : node.n;
  const first = m0.bonds.length;
  for (let i = 0; i < bonds; i++) m0.bonds.push({ a: atoms[i], b: atoms[(i + 1) % node.n], order: node.kind === "benzene" && i % 2 === 0 ? 2 : 1 });
  if (to >= 0 && (node.attach > node.n || !m0.bond(atoms[node.attach - 1], to))) return;
  if (node.kind === "benzene" && (node.double || node.triple)) return;
  for (const doubles of picks(node.double, bonds, false))
    for (const triples of picks(node.triple, bonds, false)) {
      const m1 = m0.clone();
      if (!doubles.every((l) => m1.raise(first + l - 1, 2)) || !triples.every((l) => m1.raise(first + l - 1, 3))) continue;
      for (const ols of picks(node.ol, node.n, true)) {
        const m2 = m1.clone();
        if (ols.every((l) => m2.bond(atoms[l - 1], m2.add("O")))) yield* attach(m2, node.groups, 0, atoms);
      }
    }
}

function* attach(mol: Mol, groups: PGroup[], i: number, atoms: number[]): Generator<{ mol: Mol; atoms: number[] }> {
  if (i === groups.length) yield { mol, atoms };
  else for (const locs of picks(groups[i], atoms.length, true)) for (const m of copies(mol, groups[i], locs, 0, atoms)) yield* attach(m, groups, i + 1, atoms);
}

/** Binds one copy of the group to each of the carbons `locs`. */
function* copies(mol: Mol, g: PGroup, locs: number[], k: number, atoms: number[]): Generator<Mol> {
  if (k === locs.length) return void (yield mol);
  const at = atoms[locs[k] - 1];
  if (g.node) {
    for (const built of build(mol, g.node, at)) yield* copies(built.mol, g, locs, k + 1, atoms);
    return;
  }
  const m = mol.clone();
  let fits: boolean;
  if (g.simple === "nitro") {
    const n = m.add("N", 1);
    fits = m.bond(n, at) && m.bond(n, m.add("O"), 2) && m.bond(n, m.add("O", -1));
  } else fits = m.bond(at, m.add(g.simple === "hydroxy" ? "O" : ELEMENT_OF[g.simple!]));
  if (fits) yield* copies(m, g, locs, k + 1, atoms);
}

export interface NameReading {
  /** canonical SMILES. More than one: the name leaves a position or a form (E/Z) open */
  smiles: string[];
  parsed: ParsedName;
}

const MAX_BUILT = 400; // structures tried for one name with open positions

export function readName(rdkit: RDKitModule, text: string): NameReading | null {
  for (const parsed of parseName(text)) {
    const smiles = structures(rdkit, parsed);
    if (smiles.length) return { smiles, parsed };
  }
  return null;
}

function structures(rdkit: RDKitModule, parsed: ParsedName): string[] {
  if (parsed.position && parsed.node.kind !== "benzene") return [];
  const found = new Map<string, { g: Graph; written: string; atoms: number[] }>();
  let built = 0;
  for (const { mol, atoms } of build(new Mol(), parsed.node, -1)) {
    if (++built > MAX_BUILT) break;
    if (parsed.position && !atPosition(mol, atoms, parsed.position)) continue;
    const g = mol.graph();
    const written = toSmiles(g);
    const canonical = canonicalSmiles(rdkit, written);
    if (canonical && !found.has(canonical)) found.set(canonical, { g, written, atoms });
  }
  let list = [...found.keys()];
  if (list.length > 1) {
    // The name gives no locants and several structures fit its words. Those are kept for which the name is right:
    // "methylpropane" is 2-methylpropane, because with the methyl group on carbon 1 the compound is butane.
    const right = list.filter((smiles) => sameParent(rdkit, found.get(smiles)!));
    if (right.length) list = right;
  }
  return list.flatMap((smiles) => {
    const forms = withEZForms(rdkit, smiles, 16);
    if (!parsed.stereo.length) return forms; // no E or Z in the name: both forms (§4.4)
    const exact = forms.filter((form) => hasStereo(rdkit, form, parsed.stereo, true));
    // the typed name may number the chain from the other end: (2E,4Z)-hexa-2,4-diene is (2Z,4E)
    const loose = exact.length ? exact : forms.filter((form) => hasStereo(rdkit, form, parsed.stereo, false));
    return loose.length ? loose : forms;
  });
}

/** The parent of the typed name is the parent the namer chooses, or an equal one (same atoms by symmetry). */
function sameParent(rdkit: RDKitModule, c: { g: Graph; written: string; atoms: number[] }): boolean {
  const g = graphFromSmiles(rdkit, c.written);
  const named = g && nameStructure(g);
  if (!g || !named?.ok) return false;
  const order = writingOrder(c.g).order; // RDKit numbers the atoms in the order the SMILES lists them
  const key = (atoms: number[]) => atoms.map((a) => g.ranks[a]).sort((x, y) => x - y).join();
  return key(named.name.atoms) === key(c.atoms.map((a) => order.indexOf(a)));
}

function hasStereo(rdkit: RDKitModule, smiles: string, wanted: ParsedName["stereo"], withLocants: boolean): boolean {
  const g = graphFromSmiles(rdkit, smiles);
  const named = g && nameStructure(g);
  if (!named?.ok) return false;
  const got = named.name.stereo;
  const letters = (xs: { ez: string }[]) => xs.map((x) => x.ez).sort().join();
  if (!withLocants || wanted.some((w) => w.locant === undefined)) return letters(got) === letters(wanted);
  return got.length === wanted.length && wanted.every((w) => got.some((s) => s.locant === w.locant && s.ez === w.ez));
}

/** Two carbons of the ring carry a group, and the second is `position` carbons from the first (2 = ortho). */
function atPosition(mol: Mol, ring: number[], position: number): boolean {
  const inRing = new Set(ring);
  const taken = ring.flatMap((a, i) => (mol.bonds.some((b) => (b.a === a && !inRing.has(b.b)) || (b.b === a && !inRing.has(b.a))) ? [i] : []));
  return taken.length === 2 && Math.min(taken[1] - taken[0], 6 - taken[1] + taken[0]) === position - 1;
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** Texts one typing mistake away from `text` that `reads` accepts: "propne" → propane, propene, propyne (§4.2). */
export function nearTexts(text: string, reads: (candidate: string) => boolean, limit = 6): string[] {
  const s = text.trim().toLowerCase();
  const tried = new Set([s]);
  const out: string[] = [];
  const check = (candidate: string) => {
    if (out.length >= limit || tried.has(candidate)) return;
    tried.add(candidate);
    if (reads(candidate)) out.push(candidate);
  };
  for (let i = 0; i <= s.length; i++) {
    for (const c of LETTERS) {
      check(s.slice(0, i) + c + s.slice(i)); // a letter is missing
      if (i < s.length) check(s.slice(0, i) + c + s.slice(i + 1)); // a wrong letter
    }
    if (i < s.length) check(s.slice(0, i) + s.slice(i + 1)); // a letter too many
    if (i < s.length - 1) check(s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2)); // two letters swapped
  }
  return out;
}
