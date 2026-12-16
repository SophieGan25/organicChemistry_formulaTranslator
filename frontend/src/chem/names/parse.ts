// Reads a systematic name as a structure (§7.2): English or German, current style (but-2-ene) or older style (2-butene).
// The grammar uses the tables of the renderers, so every name the app writes, it also reads.
// A name need not be the preferred one: "2-ethylpropane" is read and then shown with its right name.
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { graphFromSmiles, toSmiles, writingOrder, type Bond, type Graph } from "../graph";
import { withEZForms } from "../isomers/ez";
import { nameStructure, type NameNode, type Poly, type SuffixKind } from "../naming/namer";
import { canonicalSmiles } from "../rdkit";
import { AT_END } from "./render";
import { COMPLEX_MULTIPLIERS, HALOGENS, HETERO_RINGS, MULTIPLIERS, SIMPLE_PREFIX, STEMS, WORDS, type HeteroRing, type SimplePrefix } from "./tables";

/**
 * `locants` are missing where the name gives none: "dichloroethane". Locant 0 is the nitrogen of the amine (N-methyl).
 * A primed locant (4′) is read as 4.5, as the namer stores it.
 */
export interface PFeature {
  locants?: number[];
  count: number;
}
export interface PGroup extends PFeature {
  simple?: SimplePrefix;
  node?: PNode;
  /** bound through an oxygen atom (methoxy), or by a double bond (methylidene) */
  link?: "oxy" | "ylidene";
  /** the groups on a nitrogen: methylamino */
  amino?: PGroup[];
}
export interface PNode {
  kind: "chain" | "ring" | "benzene";
  /** number of carbons */
  n: number;
  /** two rings that share atoms: bicyclo[2.2.1]…, spiro[4.5]…, naphthalene */
  poly?: Poly;
  /** a ring with oxygen or nitrogen that has a name of its own: oxolane, pyridine */
  hetero?: HeteroRing;
  /** two equal rings joined by one bond: 1,1′-biphenyl (kind "benzene"), 1,1′-bi(cyclohexane). `n` counts both rings */
  assembly?: boolean;
  /** a side group binds to its parent through the atom with this locant */
  attach: number;
  double?: PFeature;
  triple?: PFeature;
  suffix?: PFeature & { kind: SuffixKind };
  groups: PGroup[];
  /** the group on the oxygen of an ester: the first word of "ethyl ethanoate" */
  ester?: PNode;
  /** E and Z written inside a side group: [(1E)-prop-1-enyl] */
  stereo?: string;
}
export interface ParsedName {
  node: PNode;
  /** E and Z in front of the name, and those inside side groups (without a locant) */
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
  [/acetamido/g, "((1-oxoethyl)amino)"],
  [/acetyl(?!en)/g, "(1-oxoethyl)"],
  [/acetamid(?=e?$)/, "ethanamid"],
  [/formamid(?=e?$)/, "methanamid"],
  [/acetonitril(?=e?$)/, "ethannitril"],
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
/** both languages, written without a space: "oicacid", "säure" */
const both = (pick: (w: (typeof WORDS)["en"]) => string) => [...new Set([pick(WORDS.en), pick(WORDS.de)].map((word) => word.replace(" ", "")))];
const SUFFIXES = (["ol", "amine", "one", "al", "oic", "oate", "carbaldehyde", "carboxylic", "carboxylate", "amide", "nitrile", "carboxamide", "carbonitrile"] as const).map((kind) => [kind, both((w) => w[kind])] as const);
const RETAINED_SUFFIXES = (["ol", "amine", "carbaldehyde", "carboxylic", "carboxylate", "carboxamide", "carbonitrile"] as const).map((kind) => [kind, both((w) => w.retained[kind])] as const);
/** oxolane, oxolan (before -2-one), Oxolan; pyrrole for 1H-pyrrole */
/** 1,1′-biphenyl and 1,1′-bi(cyclohexane), with or without their locants, and in brackets before an ending: [1,1′-biphenyl]-4-ol */
const ASSEMBLY_WORDS = (
  [
    [{ kind: "benzene", n: 12, attach: 1, groups: [], assembly: true }, ["biphenyl"]],
    ...STEMS.flatMap((stem, n) => (n < 3 ? [] : [[{ kind: "ring", n: 2 * n, attach: 1, groups: [], assembly: true }, [`bi(cyclo${stem}ane)`, `bi(cyclo${stem}an)`]]])),
  ] as [PNode, string[]][]
).map(([node, words]) => [node, words.flatMap((w) => [w, `1,1'-${w}`]).flatMap((w) => [w, `(${w})`])] as const);
const HETERO_WORDS = HETERO_RINGS.map((ring) => [ring, [...new Set([ring.en, ring.en.replace(/e$/, ""), ring.de].flatMap((word) => [word.toLowerCase(), word.toLowerCase().replace(/^1h-/, "")]))]] as const);
/** endings that sit at the end of a chain and take no locant */
const atEnd = (kind: SuffixKind) => AT_END.includes(kind);
const isEster = (kind?: SuffixKind) => kind === "oate" || kind === "carboxylate";

type R<T> = [T, number][];
const STEREO = /^\((\d*[ez](?:,\d*[ez])*)\)-?/;

/** The grammar over one text. `names`: the text as a whole name. `groups`: the text as one carbon side group. */
function grammar(s: string) {
  const lits = (i: number, words: readonly string[]) => words.filter((w) => s.startsWith(w, i)).map((w) => i + w.length);
  const hyphen = (i: number) => (s[i] === "-" ? i + 1 : i);
  /** Locants at position i, with and without: [[2, 3], next] and [undefined, i]. "n" is the nitrogen: N-methyl */
  const locants = (i: number): [number[] | undefined, number][] => {
    const m = /^((?:\d+'?|n)(?:,(?:\d+'?|n))*)(-?)/.exec(s.slice(i, i + 80));
    if (!m || (!m[2] && m[1].includes("n"))) return [[undefined, i]];
    return [[m[1].split(",").map((x) => (x === "n" ? 0 : x.endsWith("'") ? Number(x.slice(0, -1)) + 0.5 : Number(x))), i + m[0].length], [undefined, i]];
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
    // bicyclo[2.2.1] and spiro[4.5]: square brackets are read as round ones
    const two = /^(bicyclo|spiro)\(([\d.]+)\)/.exec(s.slice(i, i + 30));
    const sizes = two ? two[2].split(".").map(Number) : [];
    const poly: Poly | undefined = two && sizes.length === (two[1] === "spiro" ? 2 : 3) ? { kind: two[1] as "bicyclo" | "spiro", sizes } : undefined;
    const total = sizes.reduce((sum, x) => sum + x, poly?.kind === "spiro" ? 1 : 2);
    for (const front of [...(s.startsWith("cyclo", i) ? ["chain", "cyclo"] : ["chain"]), ...(poly ? ["poly"] : [])]) {
      const ring = front !== "chain";
      const j = front === "cyclo" ? i + 5 : front === "poly" ? i + two![0].length : i;
      STEMS.forEach((stem, n) => {
        if (!stem || !s.startsWith(stem, j) || (ring && n < 3) || (front === "poly" && n !== total)) return;
        const base: PNode = { kind: ring ? "ring" : "chain", n, attach: 1, groups: [], ...(front === "poly" ? { poly } : {}) };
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
    const key = (["double", "triple", "suffix"] as const).find((f) => node[f] && !node[f].locants && !(f === "suffix" && atEnd(node.suffix!.kind)));
    return key && node[key]!.count === front.length ? { ...node, [key]: { ...node[key], locants: front } } : null;
  };
  const benzene = (extra: Partial<PNode> = {}): PNode => ({ kind: "benzene", n: 6, attach: 1, groups: [], ...extra });
  const parent = (i: number): R<PNode> => {
    const out: R<PNode> = [];
    // older style: the locants of the first ending stand in front of the stem (2-butene, 1,2-ethanediol)
    for (const [front, j] of locants(hyphen(i))) {
      const cores: R<PNode> = core(j).filter(([c]) => c.ended).map(([c, k]) => [c.node, k]);
      for (const k of lits(j, ["benzene", "benzen", "benzol"])) cores.push([benzene(), k]);
      for (const k of lits(j, ["naphthalene", "naphthalen", "naphthalin"])) cores.push([{ kind: "ring", n: 10, attach: 1, groups: [], poly: { kind: "naphthalene", sizes: [] } }, k]);
      const all: R<PNode> = [];
      // a ring name that starts with its own locants stands where it is: 2-methyl-1,4-dioxane
      if (!front) for (const [ring, words] of HETERO_WORDS) for (const k of lits(j, words)) cores.push([{ kind: "ring", n: ring.atoms.length, attach: 1, groups: [], hetero: ring }, k]);
      if (!front) for (const [node, words] of ASSEMBLY_WORDS) for (const k of lits(j, words)) cores.push([node, k]);
      for (const [node, k] of cores) {
        all.push([node, k]);
        for (const [kind, words] of SUFFIXES) for (const [f, e] of feature(k, words, true)) all.push([{ ...node, suffix: { ...f, kind } }, e]);
      }
      // phenol, aniline, benzaldehyde, benzoic acid: the group sits on carbon 1
      for (const [kind, words] of RETAINED_SUFFIXES) for (const k of lits(j, words)) all.push([benzene({ suffix: { kind, locants: [1], count: 1 } }), k]);
      for (const [word, group] of RETAINED_PARENTS) for (const k of lits(j, [word])) all.push([benzene({ groups: [group] }), k]);
      for (const [node, k] of all) {
        const whole = withFront(node, front);
        if (whole) out.push([whole, k]);
      }
    }
    return out;
  };
  /** methyl, cyclohexyl, phenyl, prop-2-enyl; methoxy, pentyloxy, phenoxy; methylidene */
  const carbonGroup = (i: number): R<Pick<PGroup, "node" | "link">> => {
    const out: R<Pick<PGroup, "node" | "link">> = [];
    const done = (node: PNode, e: number) => {
      out.push([{ node }, e]);
      for (const f of lits(e, ["oxy"])) out.push([{ node, link: "oxy" }, f]);
      for (const f of lits(e, ["idene", "iden"])) out.push([{ node, link: "ylidene" }, f]);
    };
    for (const k of lits(i, ["phenyl"])) done(benzene(), k);
    for (const k of lits(i, ["phenoxy"])) out.push([{ node: benzene(), link: "oxy" }, k]);
    for (const [front, j] of locants(i))
      for (const [{ node: bare, ended }, k] of core(j)) {
        const node = withFront(bare, front);
        if (!node) continue;
        for (const e of lits(k, ["yl"])) done(node, e);
        if (!ended) for (const e of lits(k, ["oxy"])) out.push([{ node, link: "oxy" }, e]); // methoxy
        // propan-2-yl: the group binds through carbon 2
        for (const [at, a] of locants(hyphen(k))) if (at?.length === 1) for (const e of lits(a, ["yl"])) done({ ...node, attach: at[0] }, e);
      }
    return out;
  };
  const group = (i: number): R<Pick<PGroup, "simple" | "node" | "link" | "amino">> => {
    const out: R<Pick<PGroup, "simple" | "node" | "link" | "amino">> = [];
    for (const [word, simple] of SIMPLE) for (const k of lits(i, [word])) out.push([{ simple }, k]);
    out.push(...carbonGroup(i));
    if (s[i] === "(") {
      // [(1E)-prop-1-enyl]: the form of a double bond inside the group
      const labels = STEREO.exec(s.slice(i + 1));
      const start = i + 1 + (labels?.[0].length ?? 0);
      for (const [groups, k] of substituents(start)) {
        // (methylamino), [ethyl(methyl)amino]: the groups in front are on the nitrogen
        if (groups.length && !labels && s.startsWith("amino)", k)) out.push([{ amino: groups }, k + 6]);
        for (const [g, e] of carbonGroup(k)) if (s[e] === ")") out.push([{ ...g, node: { ...g.node!, groups, stereo: labels?.[1] } }, e + 1]);
      }
    }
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

  return {
    names(): PNode[] {
      const out: PNode[] = [];
      for (const [groups, k] of substituents(0)) for (const [node, e] of parent(k)) if (e === s.length) out.push({ ...node, groups: [...node.groups, ...groups] });
      return out;
    },
    /** one side group, with or without parentheses around it: "1-methylethyl" */
    groups(): PNode[] {
      const out: PNode[] = [];
      for (const [g, e] of group(0)) if (e === s.length && g.node && !g.link) out.push(g.node);
      for (const [groups, k] of substituents(0)) for (const [g, e] of carbonGroup(k)) if (e === s.length && !g.link) out.push({ ...g.node!, groups });
      return out;
    },
  };
}

/** Every way the grammar reads the text, the plainest reading first. An empty list: this is no name the app knows. */
export function parseName(input: string): ParsedName[] {
  let text = input.trim().toLowerCase().replace(/[[{]/g, "(").replace(/[\]}]/g, ")").replace(/[‐‑–—]/g, "-").replace(/[′’]/g, "'").replace(/\s+acid$/, "acid");
  const stereo: ParsedName["stereo"] = [];
  const letters = (labels: string) => {
    for (const part of labels.split(",")) stereo.push({ locant: part.length > 1 ? Number(part.slice(0, -1)) : undefined, ez: part.at(-1)!.toUpperCase() as "E" | "Z" });
  };
  const front = STEREO.exec(text);
  if (front) {
    letters(front[1]);
    text = text.slice(front[0].length);
  }
  // Ethyl-(E)-but-2-enoat: in a German ester name the letter stands after the first part
  text = text.replace(/(?<=[a-z])-?\((\d*[ez](?:,\d*[ez])*)\)-/, (_, labels: string) => {
    letters(labels);
    return "-";
  });
  let position: ParsedName["position"];
  const prefix = /^(ortho|meta|para|o|m|p)-/.exec(text);
  if (prefix) {
    position = ({ o: 2, m: 3, p: 4 } as const)[prefix[1][0] as "o" | "m" | "p"];
    text = text.slice(prefix[0].length);
  }
  text = text.replace(/^n-(?!.*(?:ami[nd]|anilin))/, ""); // n-butane: the unbranched chain, which is what the plain name means. N-methyl… of an amine or amide stays.
  for (const [from, to] of RETAINED_GROUPS) text = text.replace(from, to);
  if (!text || /[^a-zäöü0-9,.()'\s-]/.test(text)) return [];

  const found = new Map<string, PNode>();
  const add = (node: PNode) => {
    const esterEnding = isEster(node.suffix?.kind);
    if (esterEnding && !node.ester) {
      // Ethylethanoat, Methyl-2-chlorpropanoat: in one word, the first group is the one on the oxygen
      const first = node.groups[0];
      if (!first?.node || first.link || first.locants || first.count !== 1) return;
      node = { ...node, groups: node.groups.slice(1), ester: first.node };
    }
    if (node.ester && !esterEnding) return;
    found.set(JSON.stringify(node), node);
  };
  // "ethyl ethanoate": the word in front of the space is the group on the oxygen of an ester
  const space = text.search(/\s/);
  if (space > 0) {
    const second = text.slice(space).replace(/\s+/g, "");
    // the form of a double bond in the acid part: ethyl (E)-but-2-enoate
    const inner = STEREO.exec(second);
    for (const ester of grammar(text.slice(0, space)).groups())
      for (const node of grammar(inner ? second.slice(inner[0].length) : second).names())
        if (isEster(node.suffix?.kind)) {
          if (inner && !stereo.length) letters(inner[1]);
          add({ ...node, ester });
        }
  }
  for (const node of grammar(text.replace(/\s+/g, "")).names()) add(node);

  // "tetradecylbenzene" is one C14 group rather than four decyl groups: the reading with the fewest groups comes first
  const size = (node: PNode) => node.groups.reduce((sum, g) => sum + g.count, 0);
  const ofGroups = (groups: PGroup[]): string[] => groups.flatMap((g) => (g.node ? inGroups(g.node) : ofGroups(g.amino ?? [])));
  const inGroups = (node: PNode): string[] => [node.stereo ?? "", ...ofGroups(node.groups)].filter(Boolean);
  return [...found.values()]
    .sort((a, b) => size(a) - size(b))
    .map((node) => ({ node, stereo: [...stereo, ...inGroups(node).flatMap((labels) => labels.split(",").map((part) => ({ ez: part.at(-1)!.toUpperCase() as "E" | "Z" })))], position }));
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
  /** a new atom bound to `a`; -1 when `a` has no bond left for it */
  on(a: number, el: string, order: 1 | 2 | 3 = 1) {
    const atom = this.add(el);
    return this.bond(a, atom, order) ? atom : -1;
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
    if (f.locants.every((l) => Number.isInteger(l) && l >= 0 && l <= max)) yield f.locants;
  } else {
    const walk = function* (from: number, left: number): Generator<number[]> {
      if (!left) yield [];
      else for (let l = from; l <= max; l++) for (const rest of walk(repeat ? l : l + 1, left - 1)) yield [l, ...rest];
    };
    yield* walk(1, f.count);
  }
}

/** The atoms of the parent that later parts bind to: its carbons, the nitrogen of its amine, the oxygen of its ester. */
interface Sites {
  atoms: number[];
  nitrogen: number[];
  oxygen: number[];
}

/** Adds the principal group at carbon `at`. false: the carbon has no bond left for it. */
function addSuffix(m: Mol, kind: SuffixKind, at: number, sites: Sites): boolean {
  // -carbaldehyde, -carboxylic acid: the group has a carbon of its own
  const c = kind === "carbaldehyde" || kind === "carboxylic" || kind === "carboxylate" || kind === "carboxamide" || kind === "carbonitrile" ? m.on(at, "C") : at;
  if (c < 0) return false;
  switch (kind) {
    case "ol":
      return m.on(at, "O") >= 0;
    case "amine":
      return sites.nitrogen.push(m.on(at, "N")) > 0 && sites.nitrogen.at(-1)! >= 0;
    case "one":
      return m.on(at, "O", 2) >= 0;
    case "al":
    case "carbaldehyde":
      return m.on(c, "O", 2) >= 0 && m.free(c) > 0; // an aldehyde carbon keeps one hydrogen
    case "oic":
    case "carboxylic":
      return m.on(c, "O", 2) >= 0 && m.on(c, "O") >= 0;
    case "amide":
    case "carboxamide":
      return m.on(c, "O", 2) >= 0 && sites.nitrogen.push(m.on(c, "N")) > 0 && sites.nitrogen.at(-1)! >= 0;
    case "nitrile":
    case "carbonitrile":
      return m.on(c, "N", 3) >= 0;
    case "oate":
    case "carboxylate":
      return m.on(c, "O", 2) >= 0 && sites.oxygen.push(m.on(c, "O")) > 0 && sites.oxygen.at(-1)! >= 0;
  }
}

/** The bonds of a parent, as [locant, locant, order], by the numbering rules of its kind. */
function skeleton(node: PNode): [number, number, 1 | 2][] {
  const n = node.n;
  const run = (from: number, to: number): [number, number, 1 | 2][] => Array.from({ length: Math.max(0, to - from) }, (_, k) => [from + k, from + k + 1, 1]);
  const p = node.poly;
  if (node.assembly) {
    // each ring 1…size, then size + 1…n (1′…), joined by the bond 1–1′
    const size = n / 2;
    const ring = (o: number) => [...run(o + 1, o + size), [o + size, o + 1, 1] as [number, number, 1]].map(([i, j], k): [number, number, 1 | 2] => [i, j, node.kind === "benzene" && k % 2 === 0 ? 2 : 1]);
    return [...ring(0), ...ring(size), [1, size + 1, 1]];
  }
  // naphthalene: 9 is carbon 4a and 10 is carbon 8a
  if (p?.kind === "naphthalene") return [[1, 2, 2], [2, 3, 1], [3, 4, 2], [4, 9, 1], [9, 5, 1], [5, 6, 2], [6, 7, 1], [7, 8, 2], [8, 10, 1], [10, 1, 1], [9, 10, 2]];
  // spiro[a.b]: the smaller ring is 1…a, the shared atom is a + 1
  if (p?.kind === "spiro") return [...run(1, n), [1, p.sizes[0] + 1, 1], [n, p.sizes[0] + 1, 1]];
  if (p?.kind === "bicyclo") {
    // bicyclo[x.y.z]: bridgeheads 1 and x + 2; the main ring is closed after x + y + 2; then the bridge of z atoms
    const [x, y, z] = p.sizes;
    const main = x + y + 2;
    return [...run(1, main), [main, 1, 1], ...(z ? ([[1, main + 1, 1], ...run(main + 1, n), [n, x + 2, 1]] as [number, number, 1][]) : ([[1, x + 2, 1]] as [number, number, 1][]))];
  }
  if (node.kind === "chain") return run(1, n);
  return [...run(1, n), [n, 1, 1] as [number, number, 1]].map(([i, j], k) => [i, j, node.hetero ? node.hetero.orders[k] : node.kind === "benzene" && k % 2 === 0 ? 2 : 1]);
}

/** Builds `node` into a copy of `mol`, bound to atom `to` (-1: nothing). Yields every structure the name allows. */
function* build(mol: Mol, node: PNode, to: number, order: 1 | 2 = 1): Generator<{ mol: Mol; atoms: number[] }> {
  if (!Number.isInteger(node.attach)) return;
  if (node.assembly) {
    // k′ (read as k + 0.5) is atom size + k; a locant without a prime above the ring size fits nowhere
    const size = node.n / 2;
    const at = (l: number) => (Number.isInteger(l) ? (l > size ? -1 : l) : size + Math.floor(l));
    const unprime = <T extends PFeature>(f: T): T => (f.locants ? { ...f, locants: f.locants.map(at) } : f);
    node = { ...node, suffix: node.suffix && unprime(node.suffix), groups: node.groups.map(unprime) };
  }
  const m0 = mol.clone();
  const atoms = Array.from({ length: node.n }, (_, i) => m0.add(node.hetero?.atoms[i] ?? "C"));
  /** locant → the bond from that carbon to the next one (in a single ring, the last carbon binds to carbon 1) */
  const bondAt = new Map<number, number>();
  for (const [i, j, bondOrder] of skeleton(node)) {
    if (j === i + 1 || (j === 1 && !node.poly)) bondAt.set(i, m0.bonds.length);
    m0.bonds.push({ a: atoms[i - 1], b: atoms[j - 1], order: bondOrder });
  }
  const raise = (m: Mol, l: number, bondOrder: 2 | 3) => bondAt.has(l) && m.raise(bondAt.get(l)!, bondOrder);
  if (to >= 0 && (node.attach > node.n || !m0.bond(atoms[node.attach - 1], to, order))) return;
  if ((node.kind === "benzene" || node.poly?.kind === "naphthalene" || node.hetero || node.assembly) && (node.double || node.triple)) return;
  const kind = node.suffix?.kind;
  // -al, -oic acid and -oate sit at the ends of the chain
  const ends = kind && atEnd(kind) && !node.suffix!.locants ? { ...node.suffix!, locants: [1, node.n].slice(0, node.suffix!.count) } : node.suffix;
  if (kind && atEnd(kind) && (node.kind !== "chain" || node.suffix!.count > 2)) return;
  for (const doubles of picks(node.double, node.n, false))
    for (const triples of picks(node.triple, node.n, false)) {
      const m1 = m0.clone();
      if (!doubles.every((l) => raise(m1, l, 2)) || !triples.every((l) => raise(m1, l, 3))) continue;
      for (const places of picks(ends, node.n, true)) {
        const m2 = m1.clone();
        const sites: Sites = { atoms, nitrogen: [], oxygen: [] };
        if (!places.every((l) => l > 0 && addSuffix(m2, kind!, atoms[l - 1], sites))) continue;
        // an ester has one group on its one oxygen; without that group the name is an ion, which is out of scope
        if (sites.oxygen.length !== (node.ester ? 1 : 0)) continue;
        for (const built of node.ester ? build(m2, node.ester, sites.oxygen[0]) : [{ mol: m2 }]) yield* attach(built.mol, node.groups, 0, sites);
      }
    }
}

function* attach(mol: Mol, groups: PGroup[], i: number, sites: Sites): Generator<{ mol: Mol; atoms: number[] }> {
  if (i === groups.length) yield { mol, atoms: sites.atoms };
  else for (const locs of picks(groups[i], sites.atoms.length, true)) for (const m of copies(mol, groups[i], locs, 0, sites)) yield* attach(m, groups, i + 1, sites);
}

/** Binds one copy of the group to each of the carbons `locs`. Locant 0 is the nitrogen of the amine. */
function* copies(mol: Mol, g: PGroup, locs: number[], k: number, sites: Sites): Generator<Mol> {
  if (k === locs.length) return void (yield mol);
  // N-methyl needs one nitrogen to point at
  if (locs[k] === 0 && sites.nitrogen.length !== 1) return;
  const m = mol.clone();
  let at = locs[k] === 0 ? sites.nitrogen[0] : sites.atoms[locs[k] - 1];
  if (g.link === "oxy") at = m.on(at, "O");
  if (at < 0) return;
  if (g.node) {
    for (const built of build(m, g.node, at, g.link === "ylidene" ? 2 : 1)) yield* copies(built.mol, g, locs, k + 1, sites);
    return;
  }
  if (g.amino) {
    const n = m.on(at, "N");
    if (n >= 0) for (const built of attach(m, g.amino, 0, { atoms: [n], nitrogen: [], oxygen: [] })) yield* copies(built.mol, g, locs, k + 1, sites);
    return;
  }
  let fits: boolean;
  if (g.simple === "nitro") {
    const n = m.add("N", 1);
    fits = m.bond(n, at) && m.bond(n, m.add("O"), 2) && m.bond(n, m.add("O", -1));
  } else if (g.simple === "oxo") fits = m.on(at, "O", 2) >= 0;
  else if (g.simple === "cyano") {
    const c = m.on(at, "C");
    fits = c >= 0 && m.on(c, "N", 3) >= 0;
  } else fits = m.on(at, g.simple === "hydroxy" ? "O" : g.simple === "amino" ? "N" : ELEMENT_OF[g.simple!]) >= 0;
  if (fits) yield* copies(m, g, locs, k + 1, sites);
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
  if (parsed.position && (parsed.node.kind !== "benzene" || parsed.node.assembly)) return [];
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

/** every E and Z of a name: those of the parent, and those inside its side groups */
const allStereo = (node: NameNode): { locant?: number; ez: string }[] => [...node.stereo, ...node.prefixes.flatMap((p) => ((p.node ? allStereo(p.node) : (p.amino ?? []).flatMap((q) => (q.node ? allStereo(q.node) : []))).map((s) => ({ ez: s.ez }))))];

function hasStereo(rdkit: RDKitModule, smiles: string, wanted: ParsedName["stereo"], withLocants: boolean): boolean {
  const g = graphFromSmiles(rdkit, smiles);
  const named = g && nameStructure(g);
  if (!named?.ok) return false;
  const got = allStereo(named.name);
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
