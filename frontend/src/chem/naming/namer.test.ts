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

  it("lets the highest kind of group give the ending, and names the others as prefixes", () => {
    expect(english("CC(O)CC(C)=O")).toBe("4-hydroxypentan-2-one"); // ketone before alcohol
    expect(english("CC(O)CN")).toBe("1-aminopropan-2-ol"); // alcohol before amine
    expect(english("OC(=O)CC=O")).toBe("3-oxopropanoic acid"); // acid before aldehyde
    expect(english("CC(=O)CC=O")).toBe("3-oxobutanal"); // aldehyde before ketone
    expect(english("CCOC(=O)CC(C)=O")).toBe("ethyl 3-oxobutanoate"); // ester before ketone
    expect(english("COCC(C)Cl")).toBe("2-chloro-1-methoxypropane"); // ethers and halogens are prefixes only
  });

  it("numbers a chain from the group at its end", () => {
    expect(english("CC(C)CC(O)=O")).toBe("3-methylbutanoic acid");
    expect(english("CC(C)CC=O")).toBe("3-methylbutanal");
    expect(english("C=CCC(O)=O")).toBe("but-3-enoic acid");
  });

  it("takes the chain or ring that carries the principal group as the parent", () => {
    expect(english("OC(=O)Cc1ccccc1")).toBe("2-phenylethanoic acid");
    expect(english("O=CCC1CCCCC1")).toBe("2-cyclohexylethanal");
    expect(english("NCc1ccccc1")).toBe("phenylmethanamine");
    expect(english("CC(=O)C1CCCCC1")).toBe("1-cyclohexylethan-1-one");
  });

  it("names the groups on the nitrogen of an amine with N", () => {
    expect(english("CCN(C)C(C)C")).toBe("N-ethyl-N-methylpropan-2-amine");
    expect(english("CC(C)CNC")).toBe("N,2-dimethylpropan-1-amine");
    expect(english("CN(C)c1ccccc1")).toBe("N,N-dimethylaniline");
  });

  it("names two rings that share atoms as bicyclo, spiro or naphthalene", () => {
    expect(english("C1CC2CCC1CC2")).toBe("bicyclo[2.2.2]octane");
    expect(english("CC1CC2CCC1C2")).toBe("2-methylbicyclo[2.2.1]heptane"); // not 3-, 5- or 6-methyl
    expect(english("CC1C2CCC1CC2")).toBe("7-methylbicyclo[2.2.1]heptane"); // the one-atom bridge is numbered last
    expect(english("CC1CC12CCCC2")).toBe("1-methylspiro[2.4]heptane"); // the smaller ring is numbered first
    expect(english("CC1CCCC12CC2")).toBe("4-methylspiro[2.4]heptane");
    expect(english("Cc1ccc2ccccc2c1C")).toBe("1,2-dimethylnaphthalene");
    expect(english("Cc1cccc2c(C)cccc12")).toBe("1,5-dimethylnaphthalene");
  });

  it("gives a ring with oxygen or nitrogen its own name, and number 1 to that atom", () => {
    expect(english("CC1CCCO1")).toBe("2-methyloxolane");
    expect(english("CC1CCOC1")).toBe("3-methyloxolane");
    expect(english("CC1COCCN1")).toBe("3-methylmorpholine"); // oxygen is 1, nitrogen is 4
    expect(english("Cc1cnccn1")).toBe("2-methylpyrazine");
    expect(english("Cc1c[nH]cn1")).toBe("4-methyl-1H-imidazole"); // the nitrogen with the hydrogen is 1
    expect(english("CC1CCCCC1C1CO1")).toBe("2-(2-methylcyclohexyl)oxirane"); // the ring with oxygen is the parent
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
    expect(why("NC(N)=O")).toBe("functional-group"); // urea
    expect(why("COC(N)=O")).toBe("functional-group"); // carbamate
    expect(why("CC(=O)NC(C)=O")).toBe("functional-group"); // imide
    expect(why("CC=N")).toBe("functional-group"); // imine
    expect(why("CN(C)C#N")).toBe("functional-group"); // cyanamide
    expect(why("COC(=O)CC(=O)OC")).toBe("functional-group"); // two ester groups
    expect(why("CC(=O)OC(C)=O")).toBe("functional-group"); // anhydride
    expect(why("OC(=O)CC(CC(O)=O)C(O)=O")).toBe("functional-group"); // a third acid group, off the chain
    expect(why("c1ccc2CCCCc2c1")).toBe("polycyclic"); // a benzene ring fused to another ring
    expect(why("C1C2CC3CC1CC(C2)C3")).toBe("polycyclic"); // adamantane: more than two rings
    expect(why("C1CCC2=C(C1)CCCC2")).toBe("polycyclic"); // the double bond joins the two bridgeheads
    expect(why("CC(C)C1CC2CCC1C2")).toBe("named");
    expect(why("OCCC1CC2CCC1C2")).toBe("polycyclic"); // a two-ring system as a side group
    expect(why("c1ccccc1-c1ccccc1")).toBe("named"); // 1,1′-biphenyl
    expect(why("c1ccc(cc1)-c1ccc(cc1)-c1ccccc1")).toBe("ring-assembly"); // terphenyl: three rings in a row
    expect(why("OCCc1ccc(cc1)-c1ccccc1")).toBe("ring-assembly"); // biphenyl-4-yl as a side group, not (4-phenylphenyl)
    expect(why("C1=CCCCC1C1CCCCC1")).toBe("ring-assembly"); // one of the two rings has a double bond
    expect(why("OC1CCC(CC1)C1CCCCC1")).toBe("ring-assembly"); // [1,1′-bi(cyclohexan)]-4-ol: form not settled
    expect(why("C1CCC(CC1)c1ccc(cc1)-c1ccccc1")).toBe("ring-assembly"); // another ring next to the assembly
    expect(why("C1CCC(CC1)c1ccccc1")).toBe("named"); // cyclohexylbenzene: two different rings
    expect(why("C1=COCC1")).toBe("heterocycle"); // a ring with oxygen and one double bond has no name in the table
    expect(why("C1CCC2OCCC2C1")).toBe("heterocycle"); // two rings, one with oxygen
    expect(why("OCCC1CCCO1")).toBe("heterocycle"); // a ring with oxygen as a side group
    expect(why("C".repeat(100))).toBe("too-long");
    expect(why("CC.CC")).toBe("several-molecules");
    expect(why("O")).toBe("no-carbon");
    expect(why("C/C=C1/CCCC(C)C1")).toBe("stereo-in-substituent"); // E or Z at a double bond to the ring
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
    expect(ids("CCOC(C)=O")).toEqual(["principal-group", "parent", "numbering", "ester", "assemble"]);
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
