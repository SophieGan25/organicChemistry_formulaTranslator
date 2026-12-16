// The structures of a formula that a chemistry class is most likely to mean, for the top of the isomer list (§4.4).
// C8H9NO2 has more than 100,000 structures, and the first ones Surge writes are chains such as COC=C=C=NC=C=COC.
// This stage needs no Surge: it takes the known compounds, then builds benzene derivatives or carbon chains
// with the usual groups on them.
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { analyse, degreeOfUnsaturation, family, type Family } from "../analysis/analyse";
import { graphFromSmiles } from "../graph";
import { COMMON_ENGLISH } from "../names/common";
import { nameText, renderName } from "../names/render";
import { nameStructure } from "../naming/namer";
import { elementCounts } from "../parsers/formula";
import { canonicalSmiles } from "../rdkit";
import { formulaCounts } from "./surgeRun";

/** Groups that replace a hydrogen atom of the parent, as SMILES that start at the atom bound to it. */
const GROUPS = [
  "C", "CC", "CCC", "C(C)C", "CCCC", "CC(C)C", "C(C)(C)C", "C=C", "CC=C", "C#C", // hydrocarbon groups
  "O", "OC", "OCC", "CO", "CCO", "C(C)O", "COC", // alcohols, ethers
  "N", "NC", "N(C)C", "NCC", "CN", "CCN", "C(C)N", "CNC", // amines
  "C=O", "CC=O", "C(C)=O", "C(=O)CC", "CC(C)=O", // aldehydes, ketones
  "C(=O)O", "CC(=O)O", "CCC(=O)O", "C(C)C(=O)O", "C=CC(=O)O", "C(=O)OC", "C(=O)OCC", "CC(=O)OC", "OC=O", "OC(C)=O", // acids, esters
  "C(N)=O", "CC(N)=O", "C(=O)NC", "C(=O)N(C)C", "NC=O", "NC(C)=O", "C#N", "CC#N", // amides, nitriles
  "[N+](=O)[O-]", "C[N+](=O)[O-]", "F", "Cl", "Br", "I",
];
const ELEMENTS = ["C", "H", "N", "O", "F", "Cl", "Br", "I"];
const MAX_BUILT = 300; // structures to name and sort, about 1.5 ms each

/**
 * Surge knows nitrogen with three bonds only, so it writes no nitro compounds. Each nitrite (R–O–N=O) stands for the
 * nitro compound (R–NO2) with the same formula. Returns the nitro forms of a SMILES RDKit wrote, without the SMILES itself.
 */
export function nitroForms(smiles: string): string[] {
  const found = new Set([smiles]);
  for (const s of found) {
    if (s.startsWith("O=NO") && s.length > 4) found.add(`O=[N+]([O-])${s.slice(4)}`);
    for (const m of s.matchAll(/ON=O(?=\)|$)/g)) if (m.index) found.add(`${s.slice(0, m.index)}[N+](=O)[O-]${s.slice(m.index + 4)}`);
  }
  found.delete(smiles);
  return [...found];
}

/** Every way to put `groups` on a benzene ring (n = 0) or on a chain of n carbons, as SMILES. Mirror images are written once. */
function* placements(n: number, groups: string[]): Generator<string> {
  const size = n || 6;
  const seen = new Set<string>();
  const slots: string[][] = Array.from({ length: size }, () => []);
  const write = (s: string[][]) =>
    s.map((own, i) => (n ? "C" : i === 0 || i === 5 ? "c1" : "c") + [...own].sort().map((x) => `(${x})`).join("")).join("");
  const room = (i: number) => (n === 0 ? 1 : n === 1 ? 4 : i === 0 || i === n - 1 ? 3 : 2);
  function* place(k: number): Generator<string> {
    if (k === groups.length) {
      const turns = n ? [slots] : slots.map((_, i) => [...slots.slice(i), ...slots.slice(0, i)]);
      const key = turns.flatMap((t) => [write(t), write([...t].reverse())]).sort()[0];
      if (!seen.has(key)) yield (seen.add(key), key);
      return;
    }
    for (let i = 0; i < (n || k > 0 ? size : 1); i++) {
      // two O or N on one chain carbon would be a hydrate or an aminal, which do not last
      if (slots[i].length >= room(i) || (/^[ON]/.test(groups[k]) && slots[i].some((x) => /^[ON]/.test(x)))) continue;
      slots[i].push(groups[k]);
      yield* place(k + 1);
      slots[i].pop();
    }
  }
  yield* place(0);
}

/** Every choice of `count` groups that adds exactly the atoms in `rest`. */
function* choices(atoms: number[][], rest: number[], count: number, from = 0): Generator<string[]> {
  if (count === 0) {
    if (rest.every((x) => x === 0)) yield [];
    return;
  }
  for (let i = from; i < GROUPS.length; i++) {
    const left = rest.map((x, e) => x - atoms[i][e]);
    if (left.some((x, e) => x < 0 && ELEMENTS[e] !== "H")) continue;
    for (const more of choices(atoms, left, count - 1, i)) yield [GROUPS[i], ...more];
  }
}

/** Up to `max` SMILES: known compounds first, then each class of compound in turn, the shortest names first. */
export function likelyIsomers(rdkit: RDKitModule, formula: string, max: number, deadline: number): string[] {
  const counts = formulaCounts(formula);
  if (!counts || !(counts.has("N") || counts.has("O"))) return []; // Surge's own order is good for hydrocarbons
  const vector = (m: Map<string, number>) => ELEMENTS.map((el) => m.get(el) ?? 0);
  const target = vector(counts);
  const atomsOf = (smiles: string) => vector(elementCounts(graphFromSmiles(rdkit, smiles)!));

  const classes = new Map<Family, { smiles: string; length: number }[]>();
  const seen = new Set<string>();
  const add = (written: string, known: boolean) => {
    const smiles = canonicalSmiles(rdkit, written);
    if (!smiles || seen.has(smiles)) return;
    seen.add(smiles);
    const g = graphFromSmiles(rdkit, smiles)!;
    const named = nameStructure(g);
    if (!known && !named.ok) return;
    const own = family(analyse(g), named.ok);
    classes.set(own, [...(classes.get(own) ?? []), { smiles, length: known || !named.ok ? 0 : nameText(renderName(named.name, "en")).length }]);
  };

  for (const smiles of new Set(COMMON_ENGLISH.flatMap(([, list]) => list)))
    if (atomsOf(smiles).every((x, e) => x === target[e])) add(smiles.replace(/[/\\]/g, ""), true);

  // what a group adds to its parent: the atoms of CH3–X without those of CH4
  const methane = atomsOf("C");
  const atoms = GROUPS.map((x) => atomsOf(`C${x}`).map((v, e) => v - methane[e]));
  const carbons = target[0];
  const benzene = carbons >= 6 && degreeOfUnsaturation(counts) >= 4;
  const parents = benzene ? [0] : Array.from({ length: carbons }, (_, i) => carbons - i);
  build: for (let count = 1; count <= 4; count++)
    for (const n of parents) {
      const rest = target.map((x, e) => x - (e === 0 ? n || 6 : e === 1 ? (n ? 2 * n + 2 : 6) : 0));
      for (const groups of choices(atoms, rest, count))
        for (const smiles of placements(n, groups)) {
          if (seen.size >= MAX_BUILT || Date.now() > deadline) break build;
          add(smiles, false);
        }
    }

  const queues = [...classes.values()].map((list) => list.sort((a, b) => a.length - b.length));
  const out: string[] = [];
  for (let i = 0; out.length < max && queues.some((q) => i < q.length); i++) for (const q of queues) if (i < q.length && out.length < max) out.push(q[i].smiles);
  return out;
}
