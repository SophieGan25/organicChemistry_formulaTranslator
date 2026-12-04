import { expect, it } from "vitest";
import { getRDKit } from "../rdkit";
import { readAs } from "./input";

// The drawing editor gives SMILES; a displayed formula carries every hydrogen as an atom of its own.
it("reads a drawn displayed formula with explicit hydrogens as its structure, with both E/Z forms", async () => {
  const rdkit = await getRDKit();
  expect(readAs(rdkit, "[H]C([H])([H])C([H])([H])O[H]", "smiles")?.smiles).toEqual(["CCO"]);
  expect(readAs(rdkit, "[H]C([H])([H])C([H])=C([H])C([H])([H])[H]", "smiles")?.smiles).toHaveLength(2);
});
