import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { canonicalSmiles, getRDKit } from "../rdkit";
import { toSmiles } from "../graph";
import { parseCondensed } from "./condensed";
import { caseReadings, isMolecular, unknownElement } from "./formula";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});
const read = (text: string, ring?: 2 | 3 | 4) => [...new Set(parseCondensed(text, ring).map((g) => canonicalSmiles(rdkit, toSmiles(g))))];
const c = (smiles: string) => canonicalSmiles(rdkit, smiles);

describe("parseCondensed", () => {
  it.each([
    ["CH3CH3", "CC"],
    ["CH3CH2CH=CH2", "C=CCC"],
    ["CH3-CH(CH3)-CH3", "CC(C)C"],
    ["CH3CH=C(CH3)CH3", "CC=C(C)C"],
    ["CH3–C(CH3)2–CH3", "CC(C)(C)C"],
    ["(CH3)3CH", "CC(C)C"],
    ["(CH3)2CHCH2CH3", "CCC(C)C"],
    ["CH3(CH2)4CH3", "CCCCCC"],
    ["CH3CH(CH2CH3)CH2CH3", "CCC(C)CC"],
    ["CH2CH2", "C=C"],
    ["CH2CHCHCH2", "C=CC=C"],
    ["CHCH", "C#C"],
    ["CH3C≡CH", "CC#C"],
    ["CH3C#CH", "CC#C"],
    ["HC≡CH", "C#C"],
    ["H2C=CH2", "C=C"],
    ["CH3CH2OH", "CCO"],
    ["C2H5OH", "CCO"],
    ["HOCH2CH2OH", "OCCO"],
    ["CH3CH(OH)CH3", "CC(C)O"],
    ["CH3CHOHCH3", "CC(C)O"],
    ["(CH3)3COH", "CC(C)(C)O"],
    ["CH3CH2Cl", "CCCl"],
    ["CH2ClCH2Cl", "ClCCCl"],
    ["CHCl3", "ClC(Cl)Cl"],
    ["CF3CH2OH", "OCC(F)(F)F"],
    ["BrCH2CH2Br", "BrCCBr"],
    ["CH3NO2", "C[N+](=O)[O-]"],
    ["C6H5CH3", "Cc1ccccc1"],
    ["C6H5OH", "Oc1ccccc1"],
    ["CH3C6H5", "Cc1ccccc1"],
    ["CH3OCH3", "COC"],
    ["CH3CHO", "CC=O"],
    ["CH3COCH3", "CC(C)=O"],
    ["CH3C(=O)CH3", "CC(C)=O"],
    ["CH3COOH", "CC(O)=O"],
    ["CH3CO2H", "CC(O)=O"],
    ["HCOOH", "OC=O"],
    ["CH3COOCH2CH3", "CCOC(C)=O"],
    ["CH3NH2", "CN"],
    ["(CH3)2NH", "CNC"],
    ["CH3CH(C2H5)CH3", "CCC(C)C"],
  ])("%s", (text, smiles) => expect(read(text)).toEqual([c(smiles)]));

  it("reads C6H4 with the second group at the position asked for", () => {
    expect(read("C6H4(CH3)2", 2)).toEqual([c("Cc1ccccc1C")]);
    expect(read("CH3C6H4CH3", 3)).toEqual([c("Cc1cccc(C)c1")]);
    expect(read("C6H4Cl2", 4)).toEqual([c("Clc1ccc(Cl)cc1")]);
  });

  it.each(["CH3", "CH5", "CH3CH", "CH3(CH3", "Xx", "C3H7OH", "CH3CH2CH2", ""])("does not read %s", (text) => expect(read(text)).toEqual([]));
});

describe("formula helpers", () => {
  it("tells a molecular formula from a condensed one", () => {
    expect(["C2H6O", "CH4", "NaCl", "CHCl3"].map(isMolecular)).toEqual([true, true, true, true]);
    expect(["CH3OH", "CH3CH3", "Xx2", "c2h6", ""].map(isMolecular)).toEqual([false, false, false, false, false]);
  });
  it("lists every reading of text without capital letters", () => {
    expect(caseReadings("c2h6")).toEqual(["C2H6"]);
    expect(caseReadings("ch3ch2oh")).toEqual(["CH3CH2OH"]);
    expect(caseReadings("co2")).toEqual(["CO2", "Co2"]);
    expect(caseReadings("no")).toEqual(["NO", "No"]);
    expect(caseReadings("cs")).toEqual(["CS", "Cs"]);
    expect(caseReadings("xx")).toEqual([]);
  });
  it("names the letters that are no element", () => {
    expect(unknownElement("CH3Xx")).toBe("Xx");
    expect(unknownElement("CH3Cl")).toBeNull();
    expect(unknownElement("propane")).toBeNull();
  });
});
