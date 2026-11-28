import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { canonicalSmiles, getRDKit } from "../rdkit";
import { graphFromSmiles } from "../graph";
import { nameText, renderName } from "../names/render";
import { nameStructure } from "./namer";
import { hasOpsin, opsinSmiles } from "./opsin";
import { REFERENCE } from "./reference";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});

const name = (smiles: string) => nameStructure(graphFromSmiles(rdkit, smiles)!);
const english = (smiles: string) => {
  const r = name(smiles);
  return r.ok ? nameText(renderName(r.name, "en")) : r.reason;
};

describe("nameStructure: reference compounds", () => {
  it.each(REFERENCE)("%s → %s", (smiles, en, de, olderEn, olderDe) => {
    const r = name(smiles);
    if (!r.ok) throw new Error(r.reason);
    expect(nameText(renderName(r.name, "en"))).toBe(en);
    expect(nameText(renderName(r.name, "de"))).toBe(de);
    expect(nameText(renderName(r.name, "en", "older"))).toBe(olderEn);
    expect(nameText(renderName(r.name, "de", "older"))).toBe(olderDe);
  });

  it.skipIf(!hasOpsin())("OPSIN reads every reference name, in both styles, as the same structure", { timeout: 60_000 }, () => {
    const back = opsinSmiles(REFERENCE.flatMap(([, en, , olderEn]) => [en, olderEn]));
    const wrong = REFERENCE.flatMap(([smiles, en, , olderEn], i) =>
      [en, olderEn].filter((_, k) => !back[2 * i + k] || canonicalSmiles(rdkit, back[2 * i + k]!) !== canonicalSmiles(rdkit, smiles)),
    );
    expect(wrong).toEqual([]);
  });
});

describe("nameStructure: rules", () => {
  it("gives the same name whatever order the SMILES is written in", () => {
    for (const smiles of ["CCC(CC)C(C)C", "CC(C)C(CC)CC", "C(C)C(C(C)C)CC"]) expect(english(smiles)).toBe("3-ethyl-2-methylpentane");
    for (const smiles of ["Clc1ccc(Br)cc1", "Brc1ccc(Cl)cc1", "c1cc(Br)ccc1Cl"]) expect(english(smiles)).toBe("1-bromo-4-chlorobenzene");
  });

  it("numbers from the end that gives the lowest locants", () => {
    expect(english("CC(C)CC(C)C(C)C")).toBe("2,3,5-trimethylhexane"); // not 2,4,5
    expect(english("CCCC=C")).toBe("pent-1-ene"); // not pent-4-ene
    expect(english("CC(Cl)CC=C")).toBe("4-chloropent-1-ene"); // the double bond comes before the chlorine
    expect(english("C=CCC(C)O")).toBe("pent-4-en-2-ol"); // -OH comes before the double bond
  });

  it("puts the double bond in the parent chain, even when a longer chain exists", () => {
    expect(english("C=C(CC)CCC")).toBe("2-ethylpent-1-ene");
  });

  it("picks the chain with more side groups when two chains are equally long", () => {
    expect(english("CC(C)C(C)C(CCC)C(C)CC")).toBe("2,3,5-trimethyl-4-propylheptane");
  });

  it("orders prefixes alphabetically, ignoring di- and tri-", () => {
    expect(english("CCC(CC)(CC)C(C)(C)C")).toBe("3,3-diethyl-2,2-dimethylpentane");
    expect(english("CC(Br)C(C)(Cl)Cl")).toBe("3-bromo-2,2-dichlorobutane");
  });

  it("gives the lower locant to the prefix cited first when the locant sets are equal", () => {
    expect(english("CCC(C)CC(CC)CC")).toBe("3-ethyl-5-methylheptane");
    expect(english("Clc1ccccc1Br")).toBe("1-bromo-2-chlorobenzene");
  });

  it("makes the ring the parent, unless the chain carries the -OH group", () => {
    expect(english("CCCCCCC1CC1")).toBe("hexylcyclopropane");
    expect(english("OCCC1CCCCC1")).toBe("2-cyclohexylethan-1-ol");
  });

  it("names E and Z from the geometry, and leaves them out when it is not given", () => {
    expect(english("C/C=C/CC")).toBe("(E)-pent-2-ene");
    expect(english("C/C=C\\CC")).toBe("(Z)-pent-2-ene");
    expect(english("CC=CCC")).toBe("pent-2-ene");
    expect(english("Cl/C=C(/Br)C")).toBe("(E)-2-bromo-1-chloroprop-1-ene");
  });

  it("says why it cannot name something", () => {
    const why = (smiles: string) => {
      const r = name(smiles);
      return r.ok ? "named" : r.reason;
    };
    expect(why("CCOC")).toBe("functional-group"); // ether
    expect(why("CC=O")).toBe("functional-group"); // aldehyde
    expect(why("CN")).toBe("functional-group"); // amine
    expect(why("c1ccc2ccccc2c1")).toBe("polycyclic"); // naphthalene
    expect(why("C1CC12CC2")).toBe("polycyclic"); // spiro
    expect(why("c1ccccc1-c1ccccc1")).toBe("ring-assembly"); // biphenyl
    expect(why("C=C1CCCCC1")).toBe("double-bond-to-substituent");
    expect(why("C".repeat(21))).toBe("too-long");
    expect(why("CC.CC")).toBe("several-molecules");
    expect(why("O")).toBe("no-carbon");
    expect(why("C/C=C/c1ccccc1")).toBe("stereo-in-substituent");
  });
});

describe("nameStructure: recorded steps and name parts", () => {
  it("records the decisions in the order a student makes them", () => {
    const ids = (smiles: string) => {
      const r = name(smiles);
      return r.ok ? r.steps.map((s) => s.id) : [];
    };
    expect(ids("CCCC")).toEqual(["parent", "assemble"]);
    expect(ids("CCC(CC)C(C)C")).toEqual(["parent", "numbering", "substituents", "alphabetical", "assemble"]);
    expect(ids("CC(C)(C)C")).toEqual(["parent", "numbering", "substituents", "multipliers", "assemble"]);
    expect(ids("C/C=C/C(C)O")).toEqual(["principal-group", "parent", "numbering", "multiple-bonds", "stereo", "assemble"]);
  });

  it("links every name part to its atoms, for colouring", () => {
    const r = name("CCC(CC)C(C)C"); // 3-ethyl-2-methylpentane
    if (!r.ok) throw new Error(r.reason);
    const segments = renderName(r.name, "en");
    expect(segments.map((s) => [s.text, s.role, s.atoms.length])).toEqual([
      ["3-ethyl", "substituent", 2],
      ["-2-methyl", "substituent", 1],
      ["pentane", "parent", 5],
    ]);
    // every carbon belongs to exactly one name part
    expect(segments.flatMap((s) => s.atoms).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});
