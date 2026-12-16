import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { canonicalSmiles, getRDKit } from "../rdkit";
import { COMMON_ENGLISH } from "../names/common";
import { hasOpsin, opsinSmiles } from "../naming/opsin";
import { readInput } from "./input";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});
const c = (smiles: string) => canonicalSmiles(rdkit, smiles)!;
/** kind, text as read, changes, then the structures */
const read = (text: string) => {
  const r = readInput(rdkit, text);
  return r.type === "read" ? [r.reading.kind, r.reading.text, r.reading.changes.join("+"), ...r.reading.smiles] : [r.type];
};
const options = (text: string) => {
  const r = readInput(rdkit, text);
  return r.type === "choose" ? r.options.map((o) => o.text + (o.kind ? ` (${o.kind})` : "")) : [r.type];
};

describe("readInput: the kind is detected", () => {
  it.each([
    ["C5H10", "molecular", []],
    ["C2H6O", "molecular", []],
    ["CH3CH2OH", "condensed", ["CCO"]],
    ["CH3-CH(CH3)-CH3", "condensed", ["CC(C)C"]],
    ["CC=C(C)C", "smiles", ["CC=C(C)C"]],
    ["c1ccccc1", "smiles", ["c1ccccc1"]],
    ["2-methylbut-2-ene", "name", ["CC=C(C)C"]],
    ["2-Methylbutan", "name", ["CCC(C)C"]],
    ["2-Methylbut-2-en", "name", ["CC=C(C)C"]],
    ["Ethin", "name", ["C#C"]],
    ["ethyne", "name", ["C#C"]],
    ["isobutane", "common", ["CC(C)C"]],
    ["Toluol", "common", ["Cc1ccccc1"]],
    ["acetic acid", "common", ["CC(O)=O"]],
    ["tert-Butanol", "common", ["CC(C)(C)O"]],
  ])("%s is read as %s", (text, kind, smiles) => expect(read(text)).toEqual([kind, text, "", ...smiles.map(c)]));

  it("gives every form or position the text leaves open", () => {
    const both = [c("C/C=C/C"), c("C/C=C\\C")].sort();
    expect(read("CH3CH=CHCH3").slice(3).sort()).toEqual(both);
    expect(read("CC=CC").slice(3).sort()).toEqual(both);
    expect(read("C/C=C/C").slice(3)).toEqual([c("C/C=C/C")]);
    expect(read("C6H4(CH3)2").slice(3)).toHaveLength(3);
    expect(read("xylene").slice(3)).toHaveLength(3);
  });
});

describe("readInput: corrections", () => {
  it("applies the safe ones and lists them", () => {
    expect(read("c2h6")).toEqual(["molecular", "C2H6", "case"]);
    expect(read("c8h9no2")).toEqual(["molecular", "C8H9NO2", "case"]); // not nobelium
    expect(read("C₈H₉NO₂")).toEqual(["molecular", "C8H9NO2", ""]);
    expect(read("ch3 ch2 oh")).toEqual(["condensed", "CH3CH2OH", "spaces+case", c("CCO")]);
    expect(read("C2 H6")).toEqual(["molecular", "C2H6", "spaces"]);
    expect(read("  propane ")).toEqual(["name", "propane", "", c("CCC")]);
  });
  it("only offers the unsafe ones", () => {
    expect(options("co2")).toEqual(["CO2", "Co2"]);
    expect(options("no")).toEqual(["NO", "No"]);
    expect(options("cs")).toEqual(["CS", "Cs"]);
    expect(options("propne")).toEqual(expect.arrayContaining(["propane", "propene", "propyne"]));
    expect(options("CO")).toEqual(["CO (molecular)", "CO (smiles)"]);
  });
  it("reads the option the user picks", () => {
    expect(readInput(rdkit, "CO", "smiles")).toMatchObject({ type: "read", reading: { kind: "smiles", smiles: [c("CO")] } });
    expect(readInput(rdkit, "CO", "molecular")).toMatchObject({ type: "read", reading: { kind: "molecular" } });
    expect(readInput(rdkit, "Co2", "molecular")).toEqual({ type: "outOfScope", text: "Co2" });
  });
  it("says what it cannot read", () => {
    expect(readInput(rdkit, "Xx")).toEqual({ type: "unreadable", element: "Xx" });
    expect(readInput(rdkit, "qwertz")).toEqual({ type: "unreadable", element: null });
    expect(readInput(rdkit, "")).toEqual({ type: "unreadable", element: null });
    expect(readInput(rdkit, "H2O")).toEqual({ type: "outOfScope", text: "H2O" });
  });
});

describe.skipIf(!hasOpsin())("common names", () => {
  // starts Java for OPSIN: near the 5 s default, so it timed out now and then
  it("stand for the structures OPSIN reads from them", { timeout: 30_000 }, () => {
    // names that stand for several structures here, and short forms OPSIN does not know
    const skip = new Set(["xylene", "cresol", "TNT", "MTBE", "THF", "MEK", "ether", "glycol", "trinitrotoluene", "dioxane", "aspirin", "alanine"]);
    const rows = COMMON_ENGLISH.filter(([name]) => !skip.has(name));
    const back = opsinSmiles(rows.map(([name]) => name));
    const wrong = rows.flatMap(([name, smiles], i) => (back[i] && c(back[i]) === c(smiles[0]) ? [] : [`${name}: ${smiles[0]} ≠ ${back[i] ?? "not read by OPSIN"}`]));
    expect(wrong).toEqual([]);
  });
});
