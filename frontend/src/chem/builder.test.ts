import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { canonicalSmiles, getRDKit } from "./rdkit";
import { bondBlocked, bondsUsed, designSmiles, GROUPS, groupBlocked, growBlocked, newDesign, resize, type Design } from "./builder";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});
const c = (smiles: string) => canonicalSmiles(rdkit, smiles);

describe("designSmiles", () => {
  it.each<[string, Design, string]>([
    ["butane", newDesign("chain"), "CCCC"],
    ["2-methylbut-2-ene", { kind: "chain", n: 4, orders: [1, 2, 1], groups: [{ id: "methyl", at: 2 }] }, "CC(C)=CC"],
    ["cyclohexene", { kind: "ring", n: 6, orders: [1, 1, 1, 1, 1, 2], groups: [] }, "C1=CCCCC1"],
    ["1-bromo-4-nitrobenzene", { kind: "benzene", n: 6, orders: [], groups: [{ id: "bromo", at: 1 }, { id: "nitro", at: 4 }] }, "Brc1ccc(cc1)[N+](=O)[O-]"],
    ["2,2-dichloropropane", { kind: "chain", n: 3, orders: [1, 1], groups: [{ id: "chloro", at: 2 }, { id: "chloro", at: 2 }] }, "CC(Cl)(Cl)C"],
    ["phenylcyclohexane", { kind: "ring", n: 6, orders: [1, 1, 1, 1, 1, 1], groups: [{ id: "phenyl", at: 6 }] }, "C1CCCCC1c1ccccc1"],
  ])("%s", (_, design, smiles) => expect(c(designSmiles(design).smiles)).toBe(c(smiles)));

  it("gives a readable structure for every group, and knows where each carbon is", () => {
    for (const g of GROUPS) expect(c(designSmiles({ ...newDesign("chain", 3), groups: [{ id: g.id, at: 2 }] }).smiles), g.id).not.toBeNull();
    // C(c2ccccc2)C(Cl)C: carbon 2 is atom 7, carbon 3 is atom 9
    expect(designSmiles({ ...newDesign("chain", 3), groups: [{ id: "phenyl", at: 1 }, { id: "chloro", at: 2 }] }).atoms).toEqual([0, 7, 9]);
  });
});

// §9: every way to give a carbon more than 4 bonds must be blocked, with the carbon and its number of bonds
describe("valence check", () => {
  const propyne: Design = { kind: "chain", n: 3, orders: [3, 1], groups: [] };
  it("blocks a bond order that is too high", () => {
    expect(bondBlocked(propyne, 1, 2)).toEqual({ carbon: 2, bonds: 5 });
    expect(bondBlocked(propyne, 1, 3)).toEqual({ carbon: 2, bonds: 6 });
    expect(bondBlocked(propyne, 1, 1)).toBeNull();
    expect(bondBlocked(newDesign("chain"), 1, 2)).toBeNull();
  });
  it("blocks a bond order that a side group leaves no room for", () => {
    const d: Design = { kind: "chain", n: 3, orders: [1, 1], groups: [{ id: "methyl", at: 2 }, { id: "chloro", at: 2 }] };
    expect(bondBlocked(d, 0, 2)).toEqual({ carbon: 2, bonds: 5 });
  });
  it("blocks a side group on a full carbon", () => {
    expect(groupBlocked(propyne, 2)).toEqual({ carbon: 2, bonds: 5 });
    expect(groupBlocked(propyne, 1)).toBeNull();
    const benzene: Design = { ...newDesign("benzene"), groups: [{ id: "methyl", at: 1 }] };
    expect(groupBlocked(benzene, 1)).toEqual({ carbon: 1, bonds: 5 });
    expect(groupBlocked(benzene, 2)).toBeNull();
    expect(groupBlocked(benzene, 1, 0)).toBeNull(); // the group is there already
  });
  it("blocks a longer chain when the last carbon is full", () => {
    expect(growBlocked({ kind: "chain", n: 2, orders: [3], groups: [{ id: "chloro", at: 2 }] })).toEqual({ carbon: 2, bonds: 5 });
    expect(growBlocked(propyne)).toBeNull();
  });
  it("blocks a double bond that closes a ring next to a double bond and a group", () => {
    const ring: Design = { kind: "ring", n: 3, orders: [2, 1, 1], groups: [{ id: "methyl", at: 1 }] };
    expect(bondBlocked(ring, 2, 2)).toEqual({ carbon: 1, bonds: 5 }); // bond 2 closes the ring: C3–C1
    expect(bondsUsed(ring, 1)).toBe(4);
  });
  it("keeps a design valid when its size changes", () => {
    const d: Design = { kind: "chain", n: 4, orders: [1, 2, 1], groups: [{ id: "methyl", at: 4 }] };
    expect(resize(d, 3)).toEqual({ kind: "chain", n: 3, orders: [1, 2], groups: [] });
    expect(resize(d, 5).orders).toEqual([1, 2, 1, 1]);
    expect(resize({ kind: "ring", n: 4, orders: [2, 1, 1, 2], groups: [] }, 5).orders).toEqual([2, 1, 1, 1, 1]);
  });
});
