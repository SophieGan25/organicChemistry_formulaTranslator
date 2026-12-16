// Names every isomer Surge generates for a set of formulas and reads each name back with OPSIN.
// The structure OPSIN builds from our name must be the structure we named.
// This catches wrong names. It cannot catch a correct but not preferred name (for example a
// numbering that is not the lowest): the reference table in namer.test.ts covers those rules.
import { describe, expect, it } from "vitest";
import { canonicalSmiles, getRDKit } from "../rdkit";
import { graphFromSmiles } from "../graph";
import { withEZForms } from "../isomers/ez";
import { runSurge } from "../isomers/surgeRun";
import { nameText, renderName } from "../names/render";
import { nameStructure } from "./namer";
import { hasOpsin, opsinSmiles } from "./opsin";

const FORMULAS = [
  "C4H10", "C5H12", "C6H14", "C7H16", "C8H18", "C9H20", // alkanes
  "C3H6", "C4H8", "C5H10", "C6H12", "C7H14", // alkenes and rings
  "C3H4", "C4H6", "C5H8", "C6H10", "C5H6", "C6H8", // alkynes, dienes, enynes, cycloalkenes
  "C6H6", "C7H8", "C8H10", "C9H12", // includes benzene and its alkyl derivatives
  "C2H5Cl", "C3H7Cl", "C4H9Br", "C3H6Cl2", "C2H2Cl2", "C3H5Cl", "C4H7Br", "C2HBrClF3", "C6H5Cl", "C6H4BrCl",
  "CH4O", "C2H6O", "C3H8O", "C4H10O", "C5H12O", "C2H6O2", "C3H8O3", "C4H8O", "C6H12O", "C3H7ClO", "C6H6O", "C7H8O",
  "C2H4O", "C3H6O", "C5H10O", "C3H4O", "C7H6O", "C8H8O", "C3H8O2", // ethers, aldehydes, ketones
  "CH2O2", "C2H4O2", "C3H6O2", "C4H8O2", "C5H10O2", "C4H6O2", "C3H4O3", "C7H6O2", "C8H8O2", // acids and esters
  "CH5N", "C2H7N", "C3H9N", "C4H11N", "C5H13N", "C2H8N2", "C3H7N", "C6H7N", "C7H9N", "C2H7NO", "C3H7NO2", // amines
  "C2H3N", "C3H5N", "C3H3N", "C4H4N2", "C2H5NO", "C3H7NO", "C4H9NO", "C3H5NO", "C3H6N2O", "C7H5N", "C7H7NO", "C8H9NO", // nitriles, amides
  "C2H5N", "C4H9N", "C5H5N", "C4H4O", "C4H5N", "C4H4N2", "C4H8O2", "C5H10O2", // rings with oxygen or nitrogen
  "C7H12", "C8H14", "C7H10", "C10H8", "C11H10", // bicyclo, spiro, naphthalene, rings with a double bond to a side group
];
const PER_FORMULA = 400;

describe.skipIf(!hasOpsin())("names read back by OPSIN", () => {
  it("gives the named structure for every isomer the namer covers", async () => {
    const rdkit = await getRDKit();
    const rows: { smiles: string; names: string[] }[] = [];
    let total = 0;
    for (const formula of FORMULAS) {
      const run = await runSurge(formula, 4, PER_FORMULA, Date.now() + 20_000);
      for (const line of run.lines) {
        for (const smiles of withEZForms(rdkit, line, 8)) {
          total++;
          const r = nameStructure(graphFromSmiles(rdkit, smiles)!);
          if (r.ok) rows.push({ smiles, names: [nameText(renderName(r.name, "en")), nameText(renderName(r.name, "en", "older"))] });
        }
      }
    }
    const back = opsinSmiles(rows.flatMap((r) => r.names));
    const wrong: string[] = [];
    rows.forEach((r, i) =>
      r.names.forEach((name, k) => {
        const got = back[2 * i + k];
        if (!got || canonicalSmiles(rdkit, got) !== r.smiles) wrong.push(`${r.smiles}  "${name}"  →  ${got ?? "not readable"}`);
      }),
    );
    expect(wrong).toEqual([]);
    // most generated structures are in scope; the rest are fused rings, heterocycles, amides …
    expect(rows.length).toBeGreaterThan(4000);
    expect(total).toBeGreaterThan(rows.length);
  }, 300_000);
});
