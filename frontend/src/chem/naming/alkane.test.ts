import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { getRDKit } from "../rdkit";
import { graphFromSmiles } from "../graph";
import { nameText, renderName } from "../names/render";
import { nameAlkane } from "./alkane";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});

const name = (smiles: string) => nameAlkane(graphFromSmiles(rdkit, smiles)!);

// SMILES, English name, German name
const REFERENCE: [string, string, string][] = [
  ["C", "methane", "Methan"],
  ["CC", "ethane", "Ethan"],
  ["CCC", "propane", "Propan"],
  ["CCCC", "butane", "Butan"],
  ["CCCCCCCCCC", "decane", "Decan"],
  ["CCCCCCCCCCCCCCCCCCCC", "icosane", "Icosan"],
  ["CC(C)C", "2-methylpropane", "2-Methylpropan"],
  ["CC(C)(C)C", "2,2-dimethylpropane", "2,2-Dimethylpropan"],
  ["CC(C)CC", "2-methylbutane", "2-Methylbutan"],
  ["CCC(C)CC", "3-methylpentane", "3-Methylpentan"],
  ["CC(C)CC(C)C", "2,4-dimethylpentane", "2,4-Dimethylpentan"],
  ["CC(C)(C)CC(C)C", "2,2,4-trimethylpentane", "2,2,4-Trimethylpentan"],
  // numbering direction: lowest locants at the first point of difference (2,3,5 not 2,4,5)
  ["CC(C)CC(C)C(C)C", "2,3,5-trimethylhexane", "2,3,5-Trimethylhexan"],
  // the ethyl branch is not the chain: the longest chain runs through it
  ["CCC(C)C(C)C", "2,3-dimethylpentane", "2,3-Dimethylpentan"],
  ["CCC(CC)C(C)C", "3-ethyl-2-methylpentane", "3-Ethyl-2-methylpentan"],
  // alphabetical order ignores di-/tri-: ethyl before dimethyl
  ["CCC(CC)(CC)C(C)(C)C", "3,3-diethyl-2,2-dimethylpentane", "3,3-Diethyl-2,2-dimethylpentan"],
  // equal locant sets {3,5}: the group cited first (ethyl) gets the lower locant
  ["CCC(C)CC(CC)CC", "3-ethyl-5-methylheptane", "3-Ethyl-5-methylheptan"],
  // two chains of 7: the one with more substituents (4, not 3) is the parent
  ["CC(C)C(C)C(CCC)C(C)CC", "2,3,5-trimethyl-4-propylheptane", "2,3,5-Trimethyl-4-propylheptan"],
  ["CCCCC(CCC)CCCC", "5-propylnonane", "5-Propylnonan"],
  // butyl < ethyl < methyl < propyl
  ["CCCCCC(CCCC)C(CC)CCC", "5-butyl-4-ethyldecane", "5-Butyl-4-ethyldecan"],
];

describe("nameAlkane", () => {
  it.each(REFERENCE)("%s → %s / %s", (smiles, en, de) => {
    const r = name(smiles);
    if (!r.ok) throw new Error(r.reason);
    expect(nameText(renderName(r.name, "en"))).toBe(en);
    expect(nameText(renderName(r.name, "de"))).toBe(de);
  });

  it("gives the same name whatever order the SMILES is written in", () => {
    for (const smiles of ["CCC(CC)C(C)C", "CC(C)C(CC)CC", "C(C)C(C(C)C)CC"]) {
      const r = name(smiles);
      expect(r.ok && nameText(renderName(r.name, "en"))).toBe("3-ethyl-2-methylpentane");
    }
  });

  it("says why it cannot name something yet", () => {
    expect(name("C=CC")).toEqual({ ok: false, reason: "not-an-alkane" });
    expect(name("CCO")).toEqual({ ok: false, reason: "not-an-alkane" });
    expect(name("C1CCC1")).toEqual({ ok: false, reason: "ring" });
    expect(name("CCCC(C(C)C)CCC")).toEqual({ ok: false, reason: "branched-substituent" });
    expect(name("C".repeat(21))).toEqual({ ok: false, reason: "chain-too-long" });
    expect(name("CC.CC")).toEqual({ ok: false, reason: "not-an-alkane" });
  });

  it("records the steps and the atoms each name part stands for", () => {
    const r = name("CCC(CC)C(C)C"); // 3-ethyl-2-methylpentane
    if (!r.ok) throw new Error(r.reason);
    expect(r.steps.map((s) => s.id)).toEqual(["parent-chain", "numbering", "substituents", "alphabetical", "assemble"]);
    const parent = r.steps[0];
    expect(parent.id === "parent-chain" && parent.carbons).toBe(5);
    const segments = renderName(r.name, "en");
    expect(segments.map((s) => [s.text, s.role, s.atoms.length])).toEqual([
      ["3-ethyl", "substituent", 2],
      ["-2-methyl", "substituent", 1],
      ["pentane", "parent", 5],
    ]);
    // every carbon belongs to exactly one name part
    expect(segments.flatMap((s) => s.atoms).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("adds a multiplier step only when a group repeats", () => {
    const r = name("CC(C)(C)C");
    expect(r.ok && r.steps.map((s) => s.id)).toEqual(["parent-chain", "numbering", "substituents", "multipliers", "assemble"]);
    const plain = name("CCCC");
    expect(plain.ok && plain.steps.map((s) => s.id)).toEqual(["parent-chain", "assemble"]);
  });
});
