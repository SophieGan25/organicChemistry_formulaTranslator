import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { getRDKit } from "./rdkit";
import { graphFromSmiles } from "./graph";
import { nameStructure } from "./naming/namer";
import { renderName } from "./names/render";
import { structureSvg } from "./draw";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});

/** the fill colours of the marks RDKit draws behind the atoms */
const markColours = (svg: string) => new Set([...svg.matchAll(/<ellipse[^>]*?fill:(#[0-9A-F]{6})/g)].map((m) => m[1]));

describe("structureSvg", () => {
  it("marks the main chain blue and the side group orange", () => {
    const named = nameStructure(graphFromSmiles(rdkit, "CCC(C)C")!);
    if (!named.ok) throw new Error("2-methylbutane must be named");
    const svg = structureSvg(rdkit, "CCC(C)C", renderName(named.name, "en"), 200, 150);
    expect(markColours(svg).size).toBe(2);
  });

  it("draws every hydrogen in a displayed formula, in the colour of its carbon", () => {
    const named = nameStructure(graphFromSmiles(rdkit, "CCC(C)C")!);
    if (!named.ok) throw new Error("2-methylbutane must be named");
    const segments = renderName(named.name, "en");
    // C5H12: atoms 0 to 4 are carbon, 5 to 16 are hydrogen
    expect(structureSvg(rdkit, "CCC(C)C", segments, 200, 150)).not.toContain("atom-5");
    const svg = structureSvg(rdkit, "CCC(C)C", segments, 200, 150, { displayed: true });
    expect(svg).toContain("atom-16");
    expect(markColours(svg).size).toBe(2);
  });

  it("draws a structure without a name unmarked, and no element in red or green", () => {
    const svg = structureSvg(rdkit, "COCCl", null, 200, 150);
    expect(svg).toContain("<svg");
    expect(markColours(svg).size).toBe(0);
    expect(svg).not.toMatch(/#FF0000|#00CC00/);
  });

  it("returns an empty string for a SMILES RDKit cannot read", () => {
    expect(structureSvg(rdkit, "C(", null, 200, 150)).toBe("");
  });
});

describe("lone pairs", () => {
  const pairs = (smiles: string, displayed = true) => {
    const count: Record<string, number> = {};
    for (const [, atom] of structureSvg(rdkit, smiles, null, 440, 300, { displayed }).matchAll(/class='lone-pair on-(\d+)'/g)) count[atom] = (count[atom] ?? 0) + 1;
    return count;
  };
  it.each([
    ["CCO", { 2: 2 }],
    ["CN", { 1: 1 }],
    ["CC(=O)O", { 2: 2, 3: 2 }],
    ["CCl", { 1: 3 }],
    ["C[N+](=O)[O-]", { 2: 2, 3: 3 }], // none on N+
    ["CC#N", { 2: 1 }],
    ["CC", {}],
  ])("%s", (smiles, want) => expect(pairs(smiles)).toEqual(want));
  it("has none in a skeletal formula", () => expect(pairs("CCO", false)).toEqual({}));
});
