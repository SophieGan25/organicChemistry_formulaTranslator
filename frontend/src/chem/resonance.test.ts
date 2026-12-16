import { beforeAll, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { structureSvg } from "./draw";
import { graphFromSmiles } from "./graph";
import { getRDKit } from "./rdkit";
import { kekuleForms } from "./resonance";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});

it.each([
  ["c1ccccc1", 2],
  ["CC(=O)Nc1ccc(O)cc1", 2],
  ["c1ccncc1", 2],
  ["c1ccc2ccccc2c1", 3], // naphthalene
  ["c1ccccc1-c1ccccc1", 4], // two in each ring
  ["c1ccoc1", 1], // furan: the other forms have charges
  ["c1cc[nH]c1", 1],
  ["C=CC=C", 1],
  ["C1CCCCC1", 1],
])("%s has %i Kekulé structures", (smiles, n) => {
  const g = graphFromSmiles(rdkit, smiles)!;
  const forms = kekuleForms(g);
  expect(forms).toHaveLength(n);
  expect(forms[0]).toEqual(g.bonds);
  // no atom gains or loses a bond
  const sums = (bonds: typeof g.bonds) => g.atoms.map((_, i) => bonds.reduce((sum, b) => sum + (b.a === i || b.b === i ? b.order : 0), 0));
  for (const form of forms) expect(sums(form)).toEqual(sums(g.bonds));
});

it.each([true, false])("draws the second structure with the letters in the same places (displayed: %s)", (displayed) => {
  const smiles = "Cc1ccccc1O";
  const [first, second] = kekuleForms(graphFromSmiles(rdkit, smiles)!).map((bonds) => structureSvg(rdkit, smiles, null, 440, 300, { displayed, bonds }));
  const letters = (svg: string) => [...svg.matchAll(/<path class='atom-\d+' d='[^']*'/g)].map((m) => m[0]);
  /** the bonds drawn with two lines */
  const doubles = (svg: string) => {
    const lines = [...svg.matchAll(/class='bond-\d+ (atom-\d+ atom-\d+)'/g)].map((m) => m[1]);
    return [...new Set(lines.filter((x, i) => lines.indexOf(x) !== i))];
  };
  expect(letters(first).length).toBeGreaterThan(1);
  expect(letters(second)).toEqual(letters(first));
  if (displayed) expect(doubles(first).filter((x) => doubles(second).includes(x))).toEqual([]);
  expect(second).not.toBe(first);
});
