import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { getRDKit, canonicalSmiles } from "../rdkit";
import { generateIsomers } from "./isomers";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});

describe("generateIsomers", () => {
  it("lists butane and 2-methylpropane for C4H10", async () => {
    const r = await generateIsomers(rdkit, "C4H10");
    expect(r.complete).toBe(true);
    expect(r.isomers.sort()).toEqual(["CC(C)C", "CCCC"]);
  });

  it("C4H8 has 6 structures: 3 alkenes + E/Z of but-2-ene + 2 rings", async () => {
    const r = await generateIsomers(rdkit, "C4H8");
    expect(r.complete).toBe(true);
    expect(r.isomers).toHaveLength(6);
    expect(r.isomers).toContain(canonicalSmiles(rdkit, "C/C=C/C"));
    expect(r.isomers).toContain(canonicalSmiles(rdkit, "C/C=C\\C"));
  });

  it("C8H18 has 18 isomers", async () => {
    expect((await generateIsomers(rdkit, "C8H18")).isomers).toHaveLength(18);
  });

  it("stops a large formula at 50 and still contains the straight chain", async () => {
    const r = await generateIsomers(rdkit, "C20H42");
    expect(r.complete).toBe(false);
    expect(r.isomers).toHaveLength(50);
    expect(r.isomers).toContain("C".repeat(20));
  });

  // Not tested here: formulas such as C40H82, where Surge computes for minutes without printing.
  // Only ending the Web Worker stops that (isomerClient.ts), which needs a browser to test.

  it("starts with the structures a class is likely to mean", async () => {
    const first = async (formula: string) => (await generateIsomers(rdkit, formula)).isomers;
    const c = (smiles: string) => canonicalSmiles(rdkit, smiles)!;
    const list = await first("C8H9NO2");
    expect(list[0]).toBe(c("CC(=O)Nc1ccc(O)cc1")); // paracetamol
    expect(list).toContain(c("COC(=O)c1ccccc1N"));
    expect(list).toContain(c("CCc1ccc([N+](=O)[O-])cc1"));
    expect(list.filter((s) => s.includes("=C="))).toEqual([]);
    expect(new Set(list).size).toBe(list.length);
    expect(await first("C10H21NO")).toContain(c("CCCCCCCCCC(N)=O")); // a chain
  });

  it("lists nitro compounds, which Surge does not write", async () => {
    const r = await generateIsomers(rdkit, "CH3NO2");
    expect(r.complete).toBe(true);
    expect(r.isomers).toContain(canonicalSmiles(rdkit, "C[N+](=O)[O-]"));
  });

  it("puts E and Z forms next to each other", async () => {
    const r = await generateIsomers(rdkit, "C5H10");
    const i = r.isomers.indexOf(canonicalSmiles(rdkit, "C/C=C/CC")!);
    const j = r.isomers.indexOf(canonicalSmiles(rdkit, "C/C=C\\CC")!);
    expect(Math.abs(i - j)).toBe(1);
  });
});
