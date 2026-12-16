import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { canonicalSmiles, getRDKit } from "../rdkit";
import { REFERENCE } from "../naming/reference";
import { nearTexts, parseName, readName } from "./parse";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});
const c = (smiles: string) => canonicalSmiles(rdkit, smiles)!;
const flat = (smiles: string) => c(smiles.replace(/[/\\]/g, ""));
const read = (name: string) => readName(rdkit, name)?.smiles ?? [];

describe("readName", () => {
  // about 1,150 names: past the 5 s default when the whole suite runs in parallel
  it("reads every reference name back as its structure: English, German, both styles", { timeout: 30_000 }, () => {
    const wrong: string[] = [];
    for (const [smiles, ...names] of REFERENCE)
      for (const name of names) {
        const got = read(name);
        // a name without E or Z gives every form of the structure; a name with them gives that form only
        const right = /^\(/.test(name) && /[/\\]/.test(smiles) ? got.length === 1 && got[0] === c(smiles) : got.length > 0 && got.every((s) => flat(s) === flat(smiles));
        if (!right) wrong.push(`${name} → ${got.join(" ") || "not read"} (expected ${c(smiles)})`);
      }
    expect(wrong).toEqual([]);
  });

  it.each([
    ["methylpropane", ["CC(C)C"]],
    ["dimethylpropane", ["CC(C)(C)C"]],
    ["methylbutane", ["CCC(C)C"]],
    ["propanol", ["CCCO", "CC(C)O"]],
    ["dichloroethane", ["CC(Cl)Cl", "ClCCCl"]],
    ["dichlorobenzene", ["Clc1ccccc1Cl", "Clc1cccc(Cl)c1", "Clc1ccc(Cl)cc1"]],
    ["2-ethylpropane", ["CCC(C)C"]],
    ["1-methylpropane", ["CCCC"]],
    ["isopropylbenzene", ["CC(C)c1ccccc1"]],
    ["tert-butylcyclohexane", ["CC(C)(C)C1CCCCC1"]],
    ["vinyl chloride".replace(" ", ""), []],
    ["chloroethene", ["ClC=C"]],
    ["toluene", ["Cc1ccccc1"]],
    ["4-nitrotoluene", ["Cc1ccc(cc1)[N+](=O)[O-]"]],
    ["p-dichlorobenzene", ["Clc1ccc(Cl)cc1"]],
    ["o-Dichlorbenzol", ["Clc1ccccc1Cl"]],
    ["m-nitrotoluene", ["Cc1cccc(c1)[N+](=O)[O-]"]],
    ["propan-2-ylbenzene", ["CC(C)c1ccccc1"]],
    ["2-Methyl-2-buten", ["CC=C(C)C"]],
    ["n-hexane", ["CCCCCC"]],
    ["tetradecylbenzene", ["CCCCCCCCCCCCCCc1ccccc1"]],
    ["hexachlorobenzene", ["Clc1c(Cl)c(Cl)c(Cl)c(Cl)c1Cl"]],
    ["cyclohexa-1,3-diene", ["C1=CC=CCC1"]],
    ["pentane-2,4-diol", ["CC(O)CC(C)O"]],
    ["biphenyl", ["c1ccccc1-c1ccccc1"]],
    ["N-(4-hydroxyphenyl)acetamide", ["CC(=O)Nc1ccc(O)cc1"]],
    ["N-(4-Hydroxyphenyl)acetamid", ["CC(=O)Nc1ccc(O)cc1"]],
    ["4-acetamidophenol", ["CC(=O)Nc1ccc(O)cc1"]],
    ["N,N-dimethylformamide", ["CN(C)C=O"]],
    ["4-acetylbenzoic acid", ["CC(=O)c1ccc(C(=O)O)cc1"]],
    ["4-cyanobenzoic acid", ["N#Cc1ccc(C(=O)O)cc1"]],
    ["4,4'-dichlorobiphenyl", ["Clc1ccc(cc1)-c1ccc(Cl)cc1"]],
    ["biphenyl-4-ol", ["Oc1ccc(cc1)-c1ccccc1"]],
    ["[1,1'-Biphenyl]-4,4'-diol", ["Oc1ccc(cc1)-c1ccc(O)cc1"]],
    ["bi(cyclohexane)", ["C1CCCCC1C1CCCCC1"]],
    ["7-chlorobiphenyl", []],
  ])("%s", (name, smiles) => expect(read(name).sort()).toEqual(smiles.map(c).sort()));

  it("gives both forms for a name without E or Z, and one form for a name with it", () => {
    expect(read("but-2-ene").sort()).toEqual([c("C/C=C/C"), c("C/C=C\\C")].sort());
    expect(read("(E)-but-2-ene")).toEqual([c("C/C=C/C")]);
    expect(read("(Z)-2-Buten")).toEqual([c("C/C=C\\C")]);
    expect(read("(2E,4Z)-hexa-2,4-diene")).toEqual([c("C/C=C/C=C\\C")]);
  });

  it.each(["", "xyz", "methyl", "2-", "propanee", "ethylen2", "5-methylbutane-", "pentachloromethane"])("does not read %s", (name) => expect(read(name)).toEqual([]));

  it("finds names one typing mistake away", () => {
    const near = nearTexts("propne", (t) => parseName(t).length > 0);
    expect(near).toEqual(expect.arrayContaining(["propane", "propene", "propyne"]));
  });
});
