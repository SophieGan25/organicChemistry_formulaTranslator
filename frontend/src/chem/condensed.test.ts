import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { getRDKit } from "./rdkit";
import { graphFromSmiles } from "./graph";
import { nameStructure } from "./naming/namer";
import { condensedFormula } from "./condensed";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});

function pieces(smiles: string) {
  const g = graphFromSmiles(rdkit, smiles)!;
  const named = nameStructure(g);
  return condensedFormula(g, named.ok ? named.name : null);
}
const text = (smiles: string) => pieces(smiles)?.map((p) => p.text).join("") ?? null;

describe("condensedFormula", () => {
  it.each([
    ["CCCC", "CH3–CH2–CH2–CH3"],
    ["CC(N)=O", "CH3–C(=O)(NH2)"],
    ["CNC(C)=O", "CH3–C(=O)–NH–CH3"],
    ["CC#N", "CH3–C≡N"],
    ["CCC(C)C", "CH3–CH(CH3)–CH2–CH3"],
    ["CC(C)(C)C", "CH3–C(CH3)2–CH3"],
    ["CC=C(C)C", "CH3–C(CH3)=CH–CH3"],
    ["C=CCC", "CH2=CH–CH2–CH3"],
    ["C#CC", "CH≡C–CH3"],
    ["CO", "CH3–OH"],
    ["CCO", "CH3–CH2–OH"],
    ["CC(O)C", "CH3–CH(OH)–CH3"],
    ["CC(O)CO", "CH3–CH(OH)–CH2–OH"],
    ["CCCCl", "CH3–CH2–CH2Cl"],
    ["ClC(Cl)Cl", "CHCl3"],
    ["FC(Cl)Br", "CHBrClF"],
    ["CC[N+](=O)[O-]", "CH3–CH2–NO2"],
    ["CCCC(C(C)C)CCC", "CH3–CH2–CH2–CH(CH(CH3)2)–CH2–CH2–CH3"],
  ])("%s is written %s", (smiles, expected) => {
    expect(text(smiles)).toBe(expected);
  });

  it("gives the side group the substituent role and the chain the parent role", () => {
    const roles = Object.fromEntries(pieces("CCC(C)C")!.map((p) => [p.text, p.role]));
    expect(roles["(CH3)"]).toBe("substituent");
    expect(roles["CH"]).toBe("parent");
  });

  it("writes a structure without a name along its longest chain", () => {
    expect(text("COCC")).toBe("CH3–CH2–O–CH3");
    expect(text("CC(C)=O")).toBe("CH3–C(=O)–CH3");
    expect(text("CCC=O")).toBe("CH3–CH2–CH=O");
  });

  it("returns null for a ring", () => {
    expect(text("C1CCCC1")).toBeNull();
    expect(text("Cc1ccccc1")).toBeNull();
  });
});
