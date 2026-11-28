// Rule-based IUPAC namer for the v1 scope (PROJECT.md §6): chains and single rings of carbon,
// double and triple bonds, E/Z, benzene, halogens, nitro and alcohols.
// The result is a structured name (§4.8), rendered per language in names/render.ts,
// plus the recorded decisions, which become the Explanation panel (§4.5).
//
// Rule choices, where textbooks and IUPAC editions differ:
// - A ring is the parent rather than a chain (IUPAC 2013), unless the chain carries more -OH groups.
// - The parent chain is the one with the most double and triple bonds, then the longest (the rule
//   taught in schools; IUPAC 2013 puts length first, which needs "ylidene" prefixes).
// - Branched side groups are numbered from the point of attachment: (1-methylethyl), not propan-2-yl.
import { neighbours, type Bond, type Graph } from "../graph";
import { citationKey } from "../names/render";
import { COMPLEX_MULTIPLIERS, HALOGENS, MAX_CHAIN, MULTIPLIERS, type SimplePrefix } from "../names/tables";

export interface NameNode {
  kind: "chain" | "ring";
  /** a benzene ring */
  aromatic: boolean;
  /** true for a side group: attached through atoms[0] (locant 1), name ends in -yl */
  group: boolean;
  /** carbon atoms in numbering order: atoms[0] has locant 1 */
  atoms: number[];
  /** in citation order: alphabetical, then by locant */
  prefixes: Prefix[];
  /** locants of double bonds, triple bonds and -OH groups named as -ol */
  double: number[];
  triple: number[];
  ol: number[];
  stereo: { locant: number; ez: "E" | "Z" }[];
  /** no hydrogen is left on the parent atoms */
  full: boolean;
}

export interface Prefix {
  locant: number;
  /** every atom of this side group */
  atoms: number[];
  simple?: SimplePrefix;
  node?: NameNode;
}

export type Step =
  | { id: "principal-group"; locants: number[] }
  | { id: "parent"; kind: "chain" | "ring"; aromatic: boolean; atoms: number[]; choices: number }
  | { id: "numbering"; atoms: number[] }
  | { id: "multiple-bonds"; double: number[]; triple: number[] }
  | { id: "substituents"; items: Prefix[] }
  | { id: "multipliers" }
  | { id: "alphabetical" }
  | { id: "stereo"; items: { locant: number; ez: "E" | "Z" }[] }
  | { id: "assemble" };

export type NotNamed =
  | "no-carbon"
  | "several-molecules"
  | "polycyclic"
  | "functional-group"
  | "double-bond-to-substituent"
  | "stereo-in-substituent"
  | "ring-assembly"
  | "too-long"
  | "too-many-identical";

export type NamingResult = { ok: true; name: NameNode; steps: Step[] } | { ok: false; reason: NotNamed };

class Unnamed extends Error {
  reason: NotNamed;
  constructor(reason: NotNamed) {
    super(reason);
    this.reason = reason;
  }
}
const fail = (reason: NotNamed): never => {
  throw new Unnamed(reason);
};

export function nameStructure(g: Graph): NamingResult {
  try {
    return build(g);
  } catch (e) {
    if (e instanceof Unnamed) return { ok: false, reason: e.reason };
    throw e;
  }
}

type Role = "C" | "halo" | "hydroxy" | "nitro" | "nitro-o";
interface Candidate {
  atoms: number[];
  ring: boolean;
  aromatic: boolean;
}
interface Branch {
  locant: number;
  atom: number;
  from: number;
}
interface Features {
  ol: number[];
  double: number[];
  triple: number[];
  stereo: { locant: number; ez: "E" | "Z" }[];
  branches: Branch[];
}

function build(g: Graph): NamingResult {
  const n = g.atoms.length;
  const nb = g.atoms.map((_, i) => neighbours(g, i));
  const bondOf = (a: number, b: number): Bond => g.bonds[nb[a].find((x) => x.atom === b)!.bond];

  // ---- what the namer accepts -------------------------------------------------------------
  if (!g.atoms.some((a) => a.el === "C")) fail("no-carbon");
  const reached = new Set([0]);
  const queue = [0];
  while (queue.length)
    for (const x of nb[queue.pop()!])
      if (!reached.has(x.atom)) {
        reached.add(x.atom);
        queue.push(x.atom);
      }
  if (reached.size < n) fail("several-molecules");

  const role = new Array<Role | undefined>(n);
  g.atoms.forEach((a, i) => {
    if (a.el !== "N") return;
    // nitro: N+ with one carbon, one =O and one O-
    const os = nb[i].filter((x) => g.atoms[x.atom].el === "O" && nb[x.atom].length === 1);
    const cs = nb[i].filter((x) => g.atoms[x.atom].el === "C" && g.bonds[x.bond].order === 1);
    const shape = os.map((x) => `${g.bonds[x.bond].order}${g.atoms[x.atom].charge}`).sort().join();
    if (a.charge !== 1 || a.h || nb[i].length !== 3 || cs.length !== 1 || shape !== "1-1,20") fail("functional-group");
    role[i] = "nitro";
    for (const o of os) role[o.atom] = "nitro-o";
  });
  g.atoms.forEach((a, i) => {
    if (role[i]) return;
    const onCarbon = nb[i].length === 1 && g.atoms[nb[i][0].atom].el === "C" && g.bonds[nb[i][0].bond].order === 1;
    if (a.el === "C" && !a.charge) role[i] = "C";
    else if (a.el in HALOGENS && !a.charge && onCarbon) role[i] = "halo";
    else if (a.el === "O" && !a.charge && a.h === 1 && onCarbon) role[i] = "hydroxy";
    else fail("functional-group"); // ethers, carbonyl groups, amines, ions …
  });

  // every ring atom belongs to exactly one ring: no fused, bridged or spiro systems
  const ringOf = new Array<number[] | undefined>(n);
  const rings: number[][] = [];
  for (const raw of g.rings) {
    if (raw.some((a) => ringOf[a])) fail("polycyclic");
    if (raw.some((a) => role[a] !== "C")) fail("functional-group");
    if (raw.length > MAX_CHAIN) fail("too-long");
    const inRing = new Set(raw);
    const ring = [raw[0]];
    while (ring.length < raw.length) ring.push(nb[ring[ring.length - 1]].find((x) => inRing.has(x.atom) && !ring.includes(x.atom))!.atom);
    for (const a of ring) ringOf[a] = ring;
    rings.push(ring);
  }
  const isAromatic = (ring: number[]) => {
    const count = ring.filter((a) => g.aromaticAtoms.has(a)).length;
    if (count && (count !== ring.length || ring.length !== 6)) fail("functional-group");
    return count > 0;
  };
  const acyclicC = (a: number) => role[a] === "C" && !ringOf[a];

  // ---- building blocks --------------------------------------------------------------------
  /** Every maximal carbon chain that starts at `start` and avoids rings (and `prev`). */
  const pathsFrom = (start: number, prev: number): number[][] => {
    const out: number[][] = [];
    const walk = (path: number[], before: number) => {
      const next = nb[path[path.length - 1]].filter((x) => x.atom !== before && acyclicC(x.atom));
      if (!next.length) out.push([...path]);
      for (const x of next) {
        path.push(x.atom);
        walk(path, path[path.length - 2]);
        path.pop();
      }
    };
    walk([start], prev);
    return out;
  };
  const chainBonds = (path: number[]) => path.slice(1).map((a, i) => bondOf(path[i], a).order);
  /** more double and triple bonds, then longer, then more double bonds */
  const chainKey = (path: number[]) => {
    const orders = chainBonds(path);
    return [-orders.filter((o) => o > 1).length, -path.length, -orders.filter((o) => o === 2).length];
  };

  const features = (c: Candidate, group: boolean, from: number): Features => {
    const f: Features = { ol: [], double: [], triple: [], stereo: [], branches: [] };
    const len = c.atoms.length;
    const onParent = new Set(c.atoms);
    for (let i = 0; i < (c.ring ? len : len - 1); i++) {
      const bond = bondOf(c.atoms[i], c.atoms[(i + 1) % len]);
      if (c.aromatic) continue;
      if (bond.order === 2) f.double.push(i + 1);
      if (bond.order === 3) f.triple.push(i + 1);
      if (bond.ez) {
        if (group) fail("stereo-in-substituent");
        f.stereo.push({ locant: i + 1, ez: bond.ez });
      }
    }
    c.atoms.forEach((a, i) => {
      for (const x of nb[a]) {
        if (onParent.has(x.atom) || x.atom === from) continue;
        if (g.bonds[x.bond].order !== 1) fail(role[x.atom] === "C" ? "double-bond-to-substituent" : "functional-group");
        if (!group && role[x.atom] === "hydroxy") f.ol.push(i + 1);
        else f.branches.push({ locant: i + 1, atom: x.atom, from: a });
      }
    });
    return f;
  };

  /** Lowest locants: -OH first, then double and triple bonds together, then double bonds, then side groups. */
  const compareFeatures = (x: Features, y: Features) =>
    lexical(x.ol, y.ol) ||
    lexical(sorted([...x.double, ...x.triple]), sorted([...y.double, ...y.triple])) ||
    lexical(x.double, y.double) ||
    y.branches.length - x.branches.length ||
    lexical(x.branches.map((b) => b.locant), y.branches.map((b) => b.locant));

  const prefixCache = new Map<string, Omit<Prefix, "locant">>();
  const namePrefix = (b: Branch): Prefix => {
    const key = `${b.from}>${b.atom}`;
    let p = prefixCache.get(key);
    if (!p) {
      const r = role[b.atom];
      if (r === "halo") p = { atoms: [b.atom], simple: HALOGENS[g.atoms[b.atom].el] };
      else if (r === "hydroxy") p = { atoms: [b.atom], simple: "hydroxy" };
      else if (r === "nitro") p = { atoms: [b.atom, ...nb[b.atom].filter((x) => role[x.atom] === "nitro-o").map((x) => x.atom)], simple: "nitro" };
      else {
        const node = nameGroup(b.atom, b.from);
        p = { atoms: allAtoms(node), node };
      }
      prefixCache.set(key, p);
    }
    return { locant: b.locant, ...p };
  };

  /** Picks the numbering (and, between equal chains, the chain) by the lowest-locant rules. */
  const choose = (candidates: Candidate[], group: boolean, from: number): NameNode => {
    const pool = candidates.map((c) => ({ c, f: features(c, group, from) }));
    const best = pool.reduce((a, b) => (compareFeatures(a.f, b.f) <= 0 ? a : b));
    const finalists = pool
      .filter((p) => compareFeatures(p.f, best.f) === 0)
      .map((p) => ({ ...p, prefixes: cite(p.f.branches.map(namePrefix)) }));
    // still equal: lowest locant to the prefix cited first; then Z before E
    const zFirst = (f: Features) => f.stereo.map((s) => (s.ez === "Z" ? 0 : 1));
    const win = finalists.reduce((a, b) =>
      (lexical(a.prefixes.map((p) => p.locant), b.prefixes.map((p) => p.locant)) || lexical(zFirst(a.f), zFirst(b.f))) <= 0 ? a : b,
    );
    if (win.c.atoms.length > MAX_CHAIN) fail("too-long");
    checkMultipliers(win.prefixes);
    return {
      kind: win.c.ring ? "ring" : "chain",
      aromatic: win.c.aromatic,
      group,
      atoms: win.c.atoms,
      prefixes: win.prefixes,
      double: win.f.double,
      triple: win.f.triple,
      ol: win.f.ol,
      stereo: win.f.stereo,
      full: win.c.atoms.every((a) => g.atoms[a].h === 0),
    };
  };

  /** A carbon side group, numbered from its point of attachment. */
  const nameGroup = (atom: number, from: number): NameNode => {
    const ring = ringOf[atom];
    if (ring) return choose(ringNumberings(ring, isAromatic(ring), [atom]), true, from);
    return choose(bestBy(pathsFrom(atom, from), chainKey).map((atoms) => ({ atoms, ring: false, aromatic: false })), true, from);
  };

  // ---- the parent -------------------------------------------------------------------------
  const hydroxyOn = (atoms: number[]) => atoms.reduce((sum, a) => sum + nb[a].filter((x) => role[x.atom] === "hydroxy").length, 0);
  const ringSets: Candidate[] = rings.map((atoms) => ({ atoms, ring: true, aromatic: isAromatic(atoms) }));
  const chainSets: Candidate[] = g.atoms
    .map((_, i) => i)
    .filter((a) => acyclicC(a) && nb[a].filter((x) => acyclicC(x.atom)).length <= 1) // chain ends
    .flatMap((end) => pathsFrom(end, -1))
    .map((atoms) => ({ atoms, ring: false, aromatic: false }));
  // most -OH groups; a ring before a chain; then the larger ring, or the chain by chainKey
  const parentKey = (c: Candidate) => {
    if (!c.ring) return [-hydroxyOn(c.atoms), 1, ...chainKey(c.atoms)];
    const multiple = c.aromatic ? 3 : c.atoms.filter((a, i) => bondOf(a, c.atoms[(i + 1) % c.atoms.length]).order > 1).length;
    return [-hydroxyOn(c.atoms), 0, -c.atoms.length, -multiple, 0];
  };
  const bestSets = bestBy([...ringSets, ...chainSets], parentKey);
  const name = choose(
    bestSets.flatMap((c) => (c.ring ? ringNumberings(c.atoms, c.aromatic, c.atoms) : [c])),
    false,
    -1,
  );
  // two equal rings bonded to each other (biphenyl, bicyclohexyl) need ring-assembly names
  if (name.kind === "ring" && name.prefixes.some((p) => p.node?.kind === "ring" && p.node.atoms.length === name.atoms.length && p.node.aromatic === name.aromatic))
    fail("ring-assembly");

  return { ok: true, name, steps: recordSteps(name, new Set(bestSets.map((c) => sorted(c.atoms).join())).size) };
}

function recordSteps(name: NameNode, choices: number): Step[] {
  const steps: Step[] = [];
  if (name.ol.length) steps.push({ id: "principal-group", locants: name.ol });
  steps.push({ id: "parent", kind: name.kind, aromatic: name.aromatic, atoms: name.atoms, choices });
  if (name.ol.length || name.double.length || name.triple.length || name.prefixes.length) steps.push({ id: "numbering", atoms: name.atoms });
  if (name.double.length || name.triple.length) steps.push({ id: "multiple-bonds", double: name.double, triple: name.triple });
  if (name.prefixes.length) {
    steps.push({ id: "substituents", items: name.prefixes });
    const kinds = new Set(name.prefixes.map(citationKey));
    if (kinds.size < name.prefixes.length) steps.push({ id: "multipliers" });
    if (kinds.size > 1) steps.push({ id: "alphabetical" });
  }
  if (name.stereo.length) steps.push({ id: "stereo", items: name.stereo });
  steps.push({ id: "assemble" });
  return steps;
}

/** Every way to number a ring that starts at one of `starts`, in both directions. */
function ringNumberings(ring: number[], aromatic: boolean, starts: number[]): Candidate[] {
  return starts.flatMap((start) => {
    const i = ring.indexOf(start);
    const forward = [...ring.slice(i), ...ring.slice(0, i)];
    const backward = [forward[0], ...forward.slice(1).reverse()];
    return [forward, backward].map((atoms) => ({ atoms, ring: true, aromatic }));
  });
}

function allAtoms(node: NameNode): number[] {
  return [...node.atoms, ...node.prefixes.flatMap((p) => p.atoms)];
}

/** Citation order: alphabetical by name, then by locant. */
function cite(prefixes: Prefix[]): Prefix[] {
  return prefixes
    .map((p) => ({ p, key: citationKey(p) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.p.locant - b.p.locant))
    .map((x) => x.p);
}

function checkMultipliers(prefixes: Prefix[]): void {
  const counts = new Map<string, number>();
  for (const p of prefixes) {
    const count = (counts.get(citationKey(p)) ?? 0) + 1;
    counts.set(citationKey(p), count);
    // groups with their own prefixes take bis, tris …, and that table is shorter
    const table = p.node?.prefixes.length ? COMPLEX_MULTIPLIERS : MULTIPLIERS;
    if (count >= COMPLEX_MULTIPLIERS.length && count >= table.length) fail("too-many-identical");
  }
}

function bestBy<T>(items: T[], key: (item: T) => number[]): T[] {
  const keyed = items.map((item) => ({ item, key: key(item) }));
  const best = keyed.reduce((a, b) => (lexical(a.key, b.key) <= 0 ? a : b));
  return keyed.filter((k) => lexical(k.key, best.key) === 0).map((k) => k.item);
}

const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);

function lexical(a: number[], b: number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}
