import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { getRDKit, canonicalSmiles } from "../rdkit";
import { graphFromSmiles, toSmiles } from "../graph";
import { withEZForms } from "./ez";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});
const canon = (s: string) => canonicalSmiles(rdkit, s);

describe("SMILES writer", () => {
  it.each(["CCCC", "CC(C)C", "C=CC#C", "C1CCCCC1", "CC1CC1C", "C1=CC=CC=C1", "ClC(Br)C=C", "C1CC2CCC1C2", "C/C=C/C"])(
    "round-trips %s through RDKit",
    (smi) => {
      const g = graphFromSmiles(rdkit, smi)!;
      const plain = canon(smi.replace(/[/\\]/g, ""));
      expect(canon(toSmiles(g))).toBe(plain);
    },
  );
});

describe("E/Z forms", () => {
  it("gives both forms of but-2-ene", () => {
    expect(withEZForms(rdkit, "CC=CC", 10).sort()).toEqual([canon("C/C=C/C"), canon("C/C=C\\C")].sort());
  });

  it("gives one form when one carbon carries two equal groups", () => {
    expect(withEZForms(rdkit, "CC=C(C)C", 10)).toEqual([canon("CC=C(C)C")]);
    expect(withEZForms(rdkit, "C=CC", 10)).toEqual([canon("C=CC")]);
  });

  it("handles a branch as reference group", () => {
    expect(withEZForms(rdkit, "CCC(C)=CC", 10)).toHaveLength(2);
  });

  it("gives 3 forms of hexa-2,4-diene (EE, ZZ, EZ = ZE)", () => {
    expect(withEZForms(rdkit, "CC=CC=CC", 10)).toHaveLength(3);
  });

  it("gives 4 forms of hepta-2,4-diene", () => {
    expect(withEZForms(rdkit, "CC=CC=CCC", 10)).toHaveLength(4);
  });

  it("gives no E/Z for small-ring double bonds", () => {
    expect(withEZForms(rdkit, "CC1=CCCC1", 10)).toHaveLength(1);
  });

  it("writes real stereo that RDKit reads back as cis/trans", () => {
    for (const f of withEZForms(rdkit, "ClC=CBr", 10)) {
      const g = graphFromSmiles(rdkit, f)!;
      expect(g.bonds.find((b) => b.order === 2)?.stereo).toMatch(/cis|trans/);
    }
  });
});
