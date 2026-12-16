// Rule-based IUPAC namer (PROJECT.md §6): chains and rings of carbon, double and triple bonds, E/Z,
// benzene and naphthalene, two-ring systems (bicyclo, spiro), halogens, nitro, alcohols, ethers, aldehydes,
// ketones, carboxylic acids, esters, amides, nitriles and amines, and rings with oxygen or nitrogen that have a name of their own.
// The result is a structured name (§4.8), rendered per language in names/render.ts,
// plus the recorded decisions, which become the Explanation panel (§4.5).
//
// Rule choices, where textbooks and IUPAC editions differ:
// - A ring is the parent rather than a chain (IUPAC 2013), unless the chain carries more principal groups.
// - The parent chain is the one with the most double and triple bonds, then the longest (the rule
//   taught in schools; IUPAC 2013 puts length first).
// - Branched side groups are numbered from the point of attachment: (1-methylethyl), not propan-2-yl.
// - One kind of group gives the ending, in this order: carboxylic acid, ester, amide, nitrile, aldehyde, ketone,
//   alcohol, amine. The others are prefixes: cyano, oxo, hydroxy, amino; an amide that does not give the ending is amino + oxo. Halogens, nitro groups and ethers (alkoxy) are always prefixes.
import { neighbours, type Bond, type Graph } from "../graph";
import { citationKey } from "../names/render";
import { COMPLEX_MULTIPLIERS, HALOGENS, HETERO_RINGS, MAX_CHAIN, MULTIPLIERS, type HeteroRing, type SimplePrefix } from "../names/tables";

/** The ending of the principal group. The last five are for a group whose carbon is not part of a ring parent. */
export type SuffixKind = "ol" | "amine" | "one" | "al" | "oic" | "oate" | "amide" | "nitrile" | "carbaldehyde" | "carboxylic" | "carboxylate" | "carboxamide" | "carbonitrile";

/**
 * Two rings that share atoms. bicyclo: `sizes` are the atoms on the three paths between the bridgeheads, largest first.
 * spiro: the atoms of each ring without the shared atom, smaller first. naphthalene: two fused benzene rings.
 */
export interface Poly {
  kind: "bicyclo" | "spiro" | "naphthalene";
  sizes: number[];
}

export interface NameNode {
  kind: "chain" | "ring";
  /** a two-ring system; `atoms` holds every atom of it in numbering order (naphthalene: 1…8, then 4a and 8a) */
  poly?: Poly;
  /** a ring with oxygen or nitrogen; `atoms` holds every ring atom, carbon or not */
  hetero?: HeteroRing;
  /** two equal rings joined by one bond (biphenyl): `atoms` holds the first ring, then the second, each from the joining atom */
  assembly?: boolean;
  /** a benzene ring, naphthalene, or an aromatic ring with oxygen or nitrogen */
  aromatic: boolean;
  /** true for a side group: attached through atoms[0] (locant 1), name ends in -yl */
  group: boolean;
  /** carbon atoms in numbering order: atoms[0] has locant 1 */
  atoms: number[];
  /** in citation order: alphabetical, then by locant */
  prefixes: Prefix[];
  /** locants of double and triple bonds */
  double: number[];
  triple: number[];
  /** the principal group, named by the ending: -ol, -al, -one, -oic acid, -oate, -amine */
  suffix: { kind: SuffixKind; locants: number[] } | null;
  stereo: { locant: number; ez: "E" | "Z" }[];
  /** no hydrogen is left on the parent atoms */
  full: boolean;
  /** an ester: the group on the oxygen, which is the first word of the name (ethyl ethanoate) */
  ester?: { atoms: number[]; node: NameNode };
}

export interface Prefix {
  /** 0: the group is on the nitrogen of the amine or amide (N-methyl). A primed locant of a ring assembly (4′) is stored as 4.5, so it sorts between 4 and 5 */
  locant: number;
  /** every atom of this side group */
  atoms: number[];
  simple?: SimplePrefix;
  node?: NameNode;
  /** bound through an oxygen atom (methoxy), or by a double bond (methylidene) */
  link?: "oxy" | "ylidene";
  /** a nitrogen with groups of its own: methylamino, dimethylamino. The groups on it, in citation order */
  amino?: Prefix[];
}

export type Step =
  | { id: "principal-group"; kind: SuffixKind; locants: number[] }
  | { id: "parent"; kind: "chain" | "ring"; aromatic: boolean; atoms: number[]; choices: number; poly?: Poly; hetero?: HeteroRing; assembly?: boolean }
  | { id: "numbering"; atoms: number[] }
  | { id: "multiple-bonds"; double: number[]; triple: number[] }
  | { id: "substituents"; items: Prefix[] }
  | { id: "multipliers" }
  | { id: "alphabetical" }
  | { id: "stereo"; items: { locant: number; ez: "E" | "Z" }[] }
  | { id: "ester"; atoms: number[] }
  | { id: "assemble" };

export type NotNamed =
  | "no-carbon"
  | "several-molecules"
  | "polycyclic"
  | "heterocycle"
  | "functional-group"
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

/** "hetero": an oxygen or nitrogen atom that is a member of a ring */
type Role = "C" | "halo" | "hydroxy" | "nitro" | "nitro-o" | "oxo" | "ether" | "amine" | "nitrile-n" | "hetero";
/** what a carbon with a C=O or C≡N bond is */
type Carbonyl = "acid" | "ester" | "amide" | "nitrile" | "aldehyde" | "ketone";
/** the kinds of group that can give the ending, the highest first */
const PRINCIPAL = ["acid", "ester", "amide", "nitrile", "aldehyde", "ketone", "alcohol", "amine"] as const;
type Principal = (typeof PRINCIPAL)[number];

interface Candidate {
  atoms: number[];
  ring: boolean;
  aromatic: boolean;
  poly?: Poly;
  hetero?: HeteroRing;
  assembly?: boolean;
  /** every allowed numbering of a two-ring system, a ring with oxygen or nitrogen, or a ring assembly */
  numberings?: number[][];
}
interface Branch {
  locant: number;
  atom: number;
  from: number;
}
interface Features {
  suffix: number[];
  double: number[];
  triple: number[];
  stereo: { locant: number; ez: "E" | "Z" }[];
  branches: Branch[];
  /** groups on the nitrogen of the amine or amide that gives the ending */
  onN: Branch[];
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
    if (a.el !== "N" || !a.charge) return;
    // nitro: N+ with one carbon, one =O and one O-
    const os = nb[i].filter((x) => g.atoms[x.atom].el === "O" && nb[x.atom].length === 1);
    const cs = nb[i].filter((x) => g.atoms[x.atom].el === "C" && g.bonds[x.bond].order === 1);
    const shape = os.map((x) => `${g.bonds[x.bond].order}${g.atoms[x.atom].charge}`).sort().join();
    if (a.charge !== 1 || a.h || nb[i].length !== 3 || cs.length !== 1 || shape !== "1-1,20") fail("functional-group");
    role[i] = "nitro";
    for (const o of os) role[o.atom] = "nitro-o";
  });
  const ringAtoms = new Set(g.rings.flat());
  g.atoms.forEach((a, i) => {
    if (ringAtoms.has(i) && (a.el === "O" || a.el === "N") && !a.charge) role[i] = "hetero";
  });
  g.atoms.forEach((a, i) => {
    if (role[i]) return;
    if (a.el === "C" && !a.charge) return void (role[i] = "C");
    const single = nb[i].every((x) => g.bonds[x.bond].order === 1);
    // every other atom sits on carbon only: no O–O, N–O or N–N, and no ions
    if (a.charge || !nb[i].length || nb[i].some((x) => g.atoms[x.atom].el !== "C")) fail("functional-group");
    if (a.el in HALOGENS && nb[i].length === 1 && single) role[i] = "halo";
    else if (a.el === "O" && nb[i].length === 1) role[i] = single ? "hydroxy" : "oxo";
    else if (a.el === "O" && single) role[i] = "ether";
    else if (a.el === "N" && single) role[i] = "amine";
    else if (a.el === "N" && nb[i].length === 1 && g.bonds[nb[i][0].bond].order === 3) role[i] = "nitrile-n";
    else fail("functional-group"); // C=N, elements outside the scope …
  });

  // Rings that share atoms form one system. A system of one ring or of two rings can be named; larger ones cannot.
  const ringOf = new Array<number[] | undefined>(n); // the ring of an atom, in ring order
  const rings: number[][] = [];
  const polyOf = new Array<boolean>(n).fill(false); // the atom is in a two-ring system or in a ring with oxygen or nitrogen
  const systems: Candidate[] = [];
  /** the atoms of a ring in the order they are bonded */
  const around = (raw: number[]) => {
    const inRing = new Set(raw);
    const ring = [raw[0]];
    while (ring.length < raw.length) ring.push(nb[ring[ring.length - 1]].find((x) => inRing.has(x.atom) && !ring.includes(x.atom))!.atom);
    return ring;
  };
  const left = [...g.rings];
  while (left.length) {
    const system = [left.pop()!];
    for (let grown = true; grown; ) {
      const i = left.findIndex((r) => r.some((a) => system.some((s) => s.includes(a))));
      grown = i >= 0;
      if (grown) system.push(...left.splice(i, 1));
    }
    // RDKit lists three rings for a symmetric cage such as bicyclo[2.2.2]octane. Two of them hold every atom:
    // what counts is the number of bonds that must be cut to leave no ring.
    const members = new Set(system.flat());
    const cuts = g.bonds.filter((b) => members.has(b.a) && members.has(b.b)).length - members.size + 1;
    if (cuts > 2) fail("polycyclic");
    if (system.length > 2) system.splice(2);
    const carbonOnly = system.flat().every((a) => role[a] === "C");
    if (system.flat().length > MAX_CHAIN) fail("too-long");
    if (system.length === 1 && !carbonOnly) {
      // a ring with oxygen or nitrogen: it needs a name of its own, and it cannot be a side group
      const ring = around(system[0]);
      const found = heteroRing(ring, (a) => g.atoms[a].el, (a) => g.aromaticAtoms.has(a), (a, b) => bondOf(a, b).order, (a) => nb[a].length + g.atoms[a].h);
      if (!found) fail("heterocycle");
      for (const a of ring) polyOf[a] = true;
      systems.push(found!);
    } else if (!carbonOnly) fail("heterocycle");
    else if (system.length === 1) {
      const ring = around(system[0]);
      for (const a of ring) ringOf[a] = ring;
      rings.push(ring);
    } else {
      const two = twoRings(system[0], system[1], around, (a) => nb[a].map((x) => x.atom), (a) => g.aromaticAtoms.has(a));
      if (!two) fail("polycyclic"); // an aromatic ring fused to another ring, other than naphthalene
      for (const a of two!.atoms) polyOf[a] = true;
      systems.push(two!);
    }
  }
  const isAromatic = (ring: number[]) => {
    const count = ring.filter((a) => g.aromaticAtoms.has(a)).length;
    if (count && (count !== ring.length || ring.length !== 6)) fail("functional-group");
    // a ring with a triple bond (benzyne) is no benzene ring
    if (count && ring.some((a, i) => bondOf(a, ring[(i + 1) % ring.length]).order === 3)) fail("functional-group");
    return count > 0;
  };
  const acyclicC = (a: number) => role[a] === "C" && !ringOf[a] && !polyOf[a];
  const on = (a: number, r: Role) => nb[a].filter((x) => role[x.atom] === r);

  // carbons with a C=O or C≡N bond: acid, ester, amide, nitrile, aldehyde or ketone
  const carbonyl = new Array<Carbonyl | undefined>(n);
  g.atoms.forEach((atom, c) => {
    if (role[c] !== "C") return;
    if (on(c, "nitrile-n").length) {
      // a nitrile carbon sits on carbon only: no cyanates, no cyanamides
      if (on(c, "C").length + 1 !== nb[c].length) fail("functional-group");
      return void (carbonyl[c] = "nitrile");
    }
    if (!on(c, "oxo").length) return;
    const oh = on(c, "hydroxy").length;
    const or = on(c, "ether").length;
    const am = on(c, "amine").length;
    const cc = on(c, "C");
    // not covered: CO2, carbonates, carbamates, ureas, acid halides, ketenes. A C=O next to the oxygen or nitrogen of a ring is named like a ketone: oxolan-2-one
    if (on(c, "oxo").length > 1 || oh + or + am > 1 || (am && on(c, "hetero").length) || 1 + oh + or + am + cc.length + on(c, "hetero").length !== nb[c].length || cc.some((x) => g.bonds[x.bond].order !== 1)) fail("functional-group");
    carbonyl[c] = oh ? "acid" : or ? "ester" : am ? "amide" : atom.h ? "aldehyde" : "ketone";
  });
  const esters = carbonyl.filter((k) => k === "ester").length;
  // an ether oxygen between two C=O carbons is an anhydride; two-word names cover one ester group only
  if (esters > 1 || (esters && carbonyl.includes("acid"))) fail("functional-group");
  role.forEach((r, o) => {
    if (r === "ether" && nb[o].every((x) => carbonyl[x.atom])) fail("functional-group");
    if (r === "amine" && nb[o].filter((x) => carbonyl[x.atom] === "amide").length > 1) fail("functional-group"); // an imide
  });

  const present: Record<Principal, boolean> = {
    acid: carbonyl.includes("acid"),
    ester: esters > 0,
    amide: carbonyl.includes("amide"),
    nitrile: carbonyl.includes("nitrile"),
    aldehyde: carbonyl.includes("aldehyde"),
    ketone: carbonyl.includes("ketone"),
    alcohol: role.some((r, o) => r === "hydroxy" && carbonyl[nb[o][0].atom] !== "acid"),
    amine: role.includes("amine"),
  };
  const principal = PRINCIPAL.find((k) => present[k]);
  /** a carbon that is the group itself: –COOH, –COOR, –CONH2, –CN, –CHO */
  const isGroupCarbon = (a: number) => !!principal && principal !== "ketone" && carbonyl[a] === principal;
  const suffixKind = (c: Candidate): SuffixKind | null => {
    if (!principal) return null;
    if (principal === "alcohol") return "ol";
    if (principal === "amine") return "amine";
    if (principal === "ketone") return "one";
    if (principal === "amide") return c.ring ? "carboxamide" : "amide";
    if (principal === "nitrile") return c.ring ? "carbonitrile" : "nitrile";
    if (principal === "aldehyde") return c.ring ? "carbaldehyde" : "al";
    if (principal === "acid") return c.ring ? "carboxylic" : "oic";
    return c.ring ? "carboxylate" : "oate";
  };

  // ---- building blocks --------------------------------------------------------------------
  /** a nitrile carbon is part of the chain only where it gives the ending; elsewhere it is "cyano" */
  const inChain = (a: number, group: boolean) => acyclicC(a) && !(carbonyl[a] === "nitrile" && (group || principal !== "nitrile"));
  /** Every maximal carbon chain that starts at `start` and avoids rings (and `prev`). `prev` is -1 for the parent. */
  const pathsFrom = (start: number, prev: number): number[][] => {
    const out: number[][] = [];
    const walk = (path: number[], before: number) => {
      const next = nb[path[path.length - 1]].filter((x) => x.atom !== before && inChain(x.atom, prev >= 0));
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
    const f: Features = { suffix: [], double: [], triple: [], stereo: [], branches: [], onN: [] };
    const len = c.atoms.length;
    const onParent = new Set(c.atoms);
    const kind = group ? null : suffixKind(c);
    if (c.poly && !c.aromatic && !c.hetero) {
      // in a two-ring system not every bond joins atoms with numbers that follow each other;
      // a double bond between other atoms would need two locants, as in bicyclo[4.4.0]dec-1(6)-ene
      for (const bond of g.bonds) {
        if (bond.order === 1 || !onParent.has(bond.a) || !onParent.has(bond.b)) continue;
        const [i, j] = sorted([c.atoms.indexOf(bond.a), c.atoms.indexOf(bond.b)]);
        if (j - i !== 1) fail("polycyclic");
        (bond.order === 2 ? f.double : f.triple).push(i + 1);
      }
      f.double.sort((x, y) => x - y);
      f.triple.sort((x, y) => x - y);
    }
    for (let i = 0; i < (c.ring ? len : len - 1) && !c.poly && !c.hetero && !c.assembly; i++) {
      const bond = bondOf(c.atoms[i], c.atoms[(i + 1) % len]);
      if (c.aromatic) continue;
      if (bond.order === 2) f.double.push(i + 1);
      if (bond.order === 3) f.triple.push(i + 1);
      if (bond.ez) f.stereo.push({ locant: i + 1, ez: bond.ez });
    }
    c.atoms.forEach((a, i) => {
      const locant = c.assembly && i >= len / 2 ? i - len / 2 + 1.5 : i + 1; // 1′ … 6′ on the second ring
      // this carbon is the group itself: the end of a chain that is –COOH, –COOR, –CONH2, –CN or –CHO, or a C=O inside the parent
      const end = !c.ring && (i === 0 || i === len - 1) && isGroupCarbon(a) && !!kind;
      const named = end || (kind === "one" && carbonyl[a] === "ketone");
      if (named) f.suffix.push(locant);
      for (const x of nb[a]) {
        if (onParent.has(x.atom) || x.atom === from) continue;
        const r = role[x.atom];
        const order = g.bonds[x.bond].order;
        const branch = { locant, atom: x.atom, from: a };
        if (r === "oxo") {
          if (!named) f.branches.push(branch); // "oxo"
        } else if (r === "nitrile-n") {
          if (!end) fail("functional-group"); // the nitrogen of the nitrile belongs to the ending
        } else if (order !== 1) {
          // a carbon group on a double bond is an "ylidene" group; its E or Z would need a locant of its own
          if (r !== "C" || order !== 2) fail("functional-group");
          if (g.bonds[x.bond].ez) fail("stereo-in-substituent");
          f.branches.push(branch);
        } else if (r === "hydroxy") {
          // the –OH of an acid belongs to its ending; an acid that is not the ending would be "carboxy"
          if (carbonyl[a] === "acid") {
            if (!end) fail("functional-group");
          } else if (kind === "ol") f.suffix.push(locant);
          else f.branches.push(branch);
        } else if (r === "ether" && carbonyl[a] === "ester") {
          if (!end) fail("functional-group"); // the oxygen of the ester belongs to the ending -oate
        } else if (r === "amine" && kind === "amine") {
          f.suffix.push(locant);
          for (const y of nb[x.atom]) if (y.atom !== a) f.onN.push({ locant: 0, atom: y.atom, from: x.atom });
        } else if (r === "amine" && end && kind === "amide") {
          for (const y of nb[x.atom]) if (y.atom !== a) f.onN.push({ locant: 0, atom: y.atom, from: x.atom });
        } else if (r === "C" && c.ring && kind && isGroupCarbon(x.atom)) {
          f.suffix.push(locant); // -carbaldehyde, -carboxylic acid, -carboxamide
          if (kind === "carboxamide") for (const am of on(x.atom, "amine")) for (const y of nb[am.atom]) if (y.atom !== x.atom) f.onN.push({ locant: 0, atom: y.atom, from: am.atom });
        }
        else f.branches.push(branch);
      }
    });
    // N-methyl … needs one nitrogen to point at
    if (f.onN.length && f.suffix.length > 1) fail("functional-group");
    return f;
  };

  /** Lowest locants: the principal group first, then double and triple bonds together, then double bonds, then side groups. */
  const compareFeatures = (x: Features, y: Features) =>
    lexical(x.suffix, y.suffix) ||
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
      else if (r === "oxo") p = { atoms: [b.atom], simple: "oxo" };
      else if (r === "nitro") p = { atoms: [b.atom, ...on(b.atom, "nitro-o").map((x) => x.atom)], simple: "nitro" };
      else if (r === "amine") {
        const own = nb[b.atom].filter((x) => x.atom !== b.from).map((x) => namePrefix({ locant: 1, atom: x.atom, from: b.atom }));
        // –NH2, or a nitrogen with groups of its own: methylamino
        p = own.length ? { atoms: [b.atom, ...own.flatMap((x) => x.atoms)], amino: cite(own) } : { atoms: [b.atom], simple: "amino" };
      } else if (carbonyl[b.atom] === "nitrile") p = { atoms: [b.atom, ...on(b.atom, "nitrile-n").map((x) => x.atom)], simple: "cyano" };
      else if (r === "ether") {
        const far = nb[b.atom].find((x) => x.atom !== b.from)!.atom;
        if (carbonyl[far]) fail("functional-group"); // R–CO–O– as a side group
        const node = nameGroup(far, b.atom);
        p = { atoms: [b.atom, ...allAtoms(node)], node, link: "oxy" };
      } else {
        const node = nameGroup(b.atom, b.from);
        p = { atoms: allAtoms(node), node, ...(bondOf(b.atom, b.from).order === 2 ? { link: "ylidene" as const } : {}) };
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
      .map((p) => ({ ...p, prefixes: cite([...p.f.branches, ...p.f.onN].map(namePrefix)) }));
    // still equal: lowest locant to the prefix cited first; then Z before E
    const zFirst = (f: Features) => f.stereo.map((s) => (s.ez === "Z" ? 0 : 1));
    const win = finalists.reduce((a, b) =>
      (lexical(a.prefixes.map((p) => p.locant), b.prefixes.map((p) => p.locant)) || lexical(zFirst(a.f), zFirst(b.f))) <= 0 ? a : b,
    );
    if (win.c.atoms.length > MAX_CHAIN) fail("too-long");
    checkMultipliers(win.prefixes);
    const kind = group ? null : suffixKind(win.c);
    return {
      kind: win.c.ring ? "ring" : "chain",
      ...(win.c.poly ? { poly: win.c.poly } : {}),
      ...(win.c.hetero ? { hetero: win.c.hetero } : {}),
      ...(win.c.assembly ? { assembly: true } : {}),
      aromatic: win.c.aromatic,
      group,
      atoms: win.c.atoms,
      prefixes: win.prefixes,
      double: win.f.double,
      triple: win.f.triple,
      suffix: kind && win.f.suffix.length ? { kind, locants: win.f.suffix } : null,
      stereo: win.f.stereo,
      full: win.c.atoms.every((a) => g.atoms[a].h === 0),
    };
  };

  /** A carbon side group, numbered from its point of attachment. */
  const nameGroup = (atom: number, from: number): NameNode => {
    // a two-ring system or a ring with oxygen or nitrogen keeps its own numbering, so as a side group it is not bound through carbon 1
    if (polyOf[atom]) fail(systems.some((s) => s.hetero && s.atoms.includes(atom)) ? "heterocycle" : "polycyclic");
    const ring = ringOf[atom];
    if (ring) {
      const node = choose(ringNumberings(ring, isAromatic(ring), [atom]), true, from);
      if (carriesEqualRing(node)) fail("ring-assembly"); // (4-phenylphenyl) would be biphenyl-4-yl
      return node;
    }
    return choose(bestBy(pathsFrom(atom, from), chainKey).map((atoms) => ({ atoms, ring: false, aromatic: false })), true, from);
  };

  /** a ring with an equal ring as a side group: biphenyl and its like have ring-assembly names */
  const carriesEqualRing = (node: NameNode) => {
    const size = node.assembly ? node.atoms.length / 2 : node.atoms.length;
    return node.kind === "ring" && node.prefixes.some((p) => !p.link && p.node?.kind === "ring" && p.node.atoms.length === size && p.node.aromatic === node.aromatic);
  };

  // Two equal rings joined by one single bond: 1,1′-biphenyl, 1,1′-bi(cyclohexane). Each ring is numbered from
  // its joining atom; either ring can be the unprimed one. Rings with a double bond are not covered.
  const assemblies: Candidate[] = [];
  rings.forEach((a, i) =>
    rings.slice(i + 1).forEach((b) => {
      const links = g.bonds.filter((x) => (a.includes(x.a) && b.includes(x.b)) || (a.includes(x.b) && b.includes(x.a)));
      if (a.length !== b.length || links.length !== 1 || links[0].order !== 1 || isAromatic(a) !== isAromatic(b)) return;
      if (!isAromatic(a) && [a, b].some((r) => r.some((x, k) => bondOf(x, r[(k + 1) % r.length]).order > 1))) return;
      const [x, y] = a.includes(links[0].a) ? [links[0].a, links[0].b] : [links[0].b, links[0].a];
      const halves = (r: number[], start: number) => ringNumberings(r, false, [start]).map((c) => c.atoms);
      const numberings = [
        ...halves(a, x).flatMap((p) => halves(b, y).map((q) => [...p, ...q])),
        ...halves(b, y).flatMap((p) => halves(a, x).map((q) => [...p, ...q])),
      ];
      assemblies.push({ atoms: [...a, ...b], ring: true, aromatic: isAromatic(a), assembly: true, numberings });
    }),
  );
  // next to a ring assembly, another ring or ring system raises seniority questions the namer does not answer
  if (assemblies.length && (systems.length || rings.length > 2)) {
    const inAssembly = new Set(assemblies.flatMap((c) => c.atoms));
    if (systems.length || rings.some((r) => !inAssembly.has(r[0]))) fail("ring-assembly");
  }

  // ---- the parent -------------------------------------------------------------------------
  /** how many principal groups a candidate can show in its ending */
  const principalOn = (c: Candidate): number => {
    if (!principal) return 0;
    if (principal === "alcohol") return c.atoms.reduce((sum, a) => sum + (carbonyl[a] === "acid" ? 0 : on(a, "hydroxy").length), 0);
    if (principal === "amine") return c.atoms.reduce((sum, a) => sum + on(a, "amine").length, 0);
    if (principal === "ketone") return c.atoms.filter((a) => carbonyl[a] === "ketone").length;
    if (c.ring) return c.atoms.reduce((sum, a) => sum + nb[a].filter((x) => !c.atoms.includes(x.atom) && isGroupCarbon(x.atom)).length, 0);
    return [...new Set([c.atoms[0], c.atoms[c.atoms.length - 1]])].filter(isGroupCarbon).length;
  };
  const ringSets: Candidate[] = [...systems, ...assemblies, ...rings.map((atoms) => ({ atoms, ring: true, aromatic: isAromatic(atoms) }))];
  const chainSets: Candidate[] = g.atoms
    .map((_, i) => i)
    .filter((a) => inChain(a, false) && nb[a].filter((x) => inChain(x.atom, false)).length <= 1) // chain ends
    .flatMap((end) => pathsFrom(end, -1))
    .map((atoms) => ({ atoms, ring: false, aromatic: false }));
  // most principal groups; a two-ring system before a ring before a chain; then the larger ring, or the chain by chainKey
  const parentKey = (c: Candidate) => {
    if (!c.ring) return [-principalOn(c), 1, ...chainKey(c.atoms)];
    if (c.hetero) return [-principalOn(c), -2, -c.atoms.length, 0, 0];
    if (c.poly || c.assembly) return [-principalOn(c), -1, -c.atoms.length, 0, 0];
    const multiple = c.aromatic ? 3 : c.atoms.filter((a, i) => bondOf(a, c.atoms[(i + 1) % c.atoms.length]).order > 1).length;
    return [-principalOn(c), 0, -c.atoms.length, -multiple, 0];
  };
  const bestSets = bestBy([...ringSets, ...chainSets], parentKey);
  const name = choose(
    bestSets.flatMap((c) => (c.numberings ? c.numberings.map((atoms) => ({ ...c, atoms })) : c.ring ? ringNumberings(c.atoms, c.aromatic, c.atoms) : [c])),
    false,
    -1,
  );
  // three equal rings in a row (terphenyl), or a ring with an equal ring that is not an assembly (two cyclohexenes)
  if (carriesEqualRing(name)) fail("ring-assembly");
  // [1,1′-bi(cyclohexan)]-4-ol: the form of such a name is not settled here
  if (name.assembly && !name.aromatic && name.suffix) fail("ring-assembly");

  if (principal === "ester") {
    // the group on the oxygen is the first word of the name: ethyl ethanoate
    const acyl = carbonyl.indexOf("ester");
    const oxygen = on(acyl, "ether")[0].atom;
    const node = nameGroup(nb[oxygen].find((x) => x.atom !== acyl)!.atom, oxygen);
    name.ester = { atoms: [oxygen, ...allAtoms(node)], node };
    if (name.suffix?.locants.length !== 1) fail("functional-group");
  }
  return { ok: true, name, steps: recordSteps(name, new Set(bestSets.map((c) => sorted(c.atoms).join())).size) };
}

function recordSteps(name: NameNode, choices: number): Step[] {
  const steps: Step[] = [];
  if (name.suffix) steps.push({ id: "principal-group", kind: name.suffix.kind, locants: name.suffix.locants });
  steps.push({ id: "parent", kind: name.kind, aromatic: name.aromatic, atoms: name.atoms, choices, ...(name.poly ? { poly: name.poly } : {}), ...(name.hetero ? { hetero: name.hetero } : {}), ...(name.assembly ? { assembly: true } : {}) });
  if (name.suffix || name.double.length || name.triple.length || name.prefixes.length) steps.push({ id: "numbering", atoms: name.atoms });
  if (name.double.length || name.triple.length) steps.push({ id: "multiple-bonds", double: name.double, triple: name.triple });
  if (name.prefixes.length) {
    steps.push({ id: "substituents", items: name.prefixes });
    const kinds = new Set(name.prefixes.map(citationKey));
    if (kinds.size < name.prefixes.length) steps.push({ id: "multipliers" });
    if (kinds.size > 1) steps.push({ id: "alphabetical" });
  }
  if (name.stereo.length) steps.push({ id: "stereo", items: name.stereo });
  if (name.ester) steps.push({ id: "ester", atoms: name.ester.atoms });
  steps.push({ id: "assemble" });
  return steps;
}

/**
 * Two rings that share atoms, with every numbering the rules allow (P-23.2, P-24.2, P-25.1.1).
 * bicyclo: from one bridgehead around the longest path to the other, back around the next longest, then the shortest.
 * spiro: around the smaller ring from the atom next to the shared atom, through the shared atom, around the larger ring.
 * naphthalene: 1 to 4 around one ring, 5 to 8 around the other; the shared atoms are 4a and 8a.
 * null: one ring is aromatic and the system is not naphthalene.
 */
function twoRings(a: number[], b: number[], around: (ring: number[]) => number[], bonded: (atom: number) => number[], aromatic: (atom: number) => boolean): Candidate | null {
  const atoms = [...new Set([...a, ...b])];
  const shared = a.filter((x) => b.includes(x));
  const base = { atoms, ring: true };
  /** the ring from the atom after `start` round to the atom before it */
  const without = (ring: number[], start: number) => {
    const r = around(ring);
    const i = r.indexOf(start);
    return [...r.slice(i + 1), ...r.slice(0, i)];
  };
  const both = (path: number[]) => [path, path.toReversed()];
  if (atoms.every(aromatic)) {
    if (a.length !== 6 || b.length !== 6 || shared.length !== 2) return null;
    const numberings = [shared, shared.toReversed()].flatMap(([end, mid]) =>
      [
        [a, b],
        [b, a],
      ].map(([first, second]) => {
        // 1 is next to 8a (`end`) in the first ring, 4 is next to 4a (`mid`); 5 is next to 4a in the second ring
        const one = without(first, end).filter((x) => x !== mid);
        const two = without(second, mid).filter((x) => x !== end);
        return [...(bonded(one[0]).includes(end) ? one : one.toReversed()), ...(bonded(two[0]).includes(mid) ? two : two.toReversed()), mid, end];
      }),
    );
    return { ...base, aromatic: true, poly: { kind: "naphthalene", sizes: [] }, numberings };
  }
  if (atoms.some(aromatic)) return null;
  if (shared.length === 1) {
    const [small, large] = a.length <= b.length ? [a, b] : [b, a];
    const orders = small.length === large.length ? [[small, large], [large, small]] : [[small, large]];
    const numberings = orders.flatMap(([first, second]) => both(without(first, shared[0])).flatMap((p) => both(without(second, shared[0])).map((q) => [...p, shared[0], ...q])));
    return { ...base, aromatic: false, poly: { kind: "spiro", sizes: [small.length - 1, large.length - 1] }, numberings };
  }
  // bicyclo: the two bridgeheads are the atoms with three neighbours in the system
  const inside = (x: number) => bonded(x).filter((y) => atoms.includes(y));
  const heads = atoms.filter((x) => inside(x).length === 3);
  if (heads.length !== 2) return null;
  /** the three paths from `from` to `to`, without the two bridgeheads */
  const paths = (from: number, to: number) =>
    inside(from).map((start) => {
      const path: number[] = [];
      for (let prev = from, at = start; at !== to; ) {
        path.push(at);
        const next = inside(at).find((y) => y !== prev)!;
        prev = at;
        at = next;
      }
      return path;
    });
  const numberings = [heads, heads.toReversed()].flatMap(([from, to]) => {
    const ps = paths(from, to);
    return permutations([0, 1, 2])
      .filter(([x, y, z]) => ps[x].length >= ps[y].length && ps[y].length >= ps[z].length)
      .map(([x, y, z]) => [from, ...ps[x], to, ...ps[y].toReversed(), ...ps[z]]);
  });
  const sizes = paths(heads[0], heads[1]).map((p) => p.length).sort((x, y) => y - x);
  return { ...base, aromatic: false, poly: { kind: "bicyclo", sizes }, numberings };
}

/**
 * A ring with oxygen or nitrogen, if it is in the table of rings with a name of their own: every numbering that fits its entry.
 * The ring must be saturated or aromatic. `sigma`: the number of atoms and hydrogens on an atom.
 */
function heteroRing(ring: number[], el: (a: number) => string, aromatic: (a: number) => boolean, order: (a: number, b: number) => number, sigma: (a: number) => number): Candidate | null {
  const isAromatic = ring.every(aromatic);
  // saturated or aromatic only; a ring with a triple bond is neither, whatever its atoms are marked as
  if (ring.some((a, i) => order(a, ring[(i + 1) % ring.length]) > (isAromatic ? 2 : 1))) return null;
  const numberings = ring.flatMap((_, i) => {
    const forward = [...ring.slice(i), ...ring.slice(0, i)];
    return [forward, [forward[0], ...forward.slice(1).reverse()]];
  });
  for (const entry of HETERO_RINGS) {
    if (entry.orders.includes(2) !== isAromatic) continue;
    const fits = numberings.filter(
      (atoms) =>
        atoms.map(el).join("") === entry.atoms &&
        // in an aromatic ring, a nitrogen with a hydrogen or a group (three partners) is told from one without
        (!isAromatic || atoms.every((a, k) => el(a) !== "N" || (sigma(a) === 3) === !!entry.nh?.includes(k + 1))),
    );
    if (fits.length) return { atoms: fits[0], ring: true, aromatic: isAromatic, hetero: entry, numberings: fits };
  }
  return null;
}

function permutations(xs: number[]): number[][] {
  return xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));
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
    const table = p.node?.prefixes.length || p.amino ? COMPLEX_MULTIPLIERS : MULTIPLIERS;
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
