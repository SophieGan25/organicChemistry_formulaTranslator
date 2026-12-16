import { beforeAll, describe, expect, it } from "vitest";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { analyse, family, groupFormula } from "../analysis/analyse";
import { condensedFormula } from "../condensed";
import { graphFromSmiles } from "../graph";
import { nameStructure } from "../naming/namer";
import { REFERENCE } from "../naming/reference";
import { getRDKit } from "../rdkit";
import { explain, fromNameSteps, TABS, type Subject } from "./explain";

let rdkit: RDKitModule;
beforeAll(async () => {
  rdkit = await getRDKit();
});
const subject = (smiles: string): Subject => {
  const g = graphFromSmiles(rdkit, smiles)!;
  const named = nameStructure(g);
  const name = named.ok ? named.name : null;
  return { g, name, steps: named.ok ? named.steps : [], analysis: analyse(g), condensed: condensedFormula(g, name) };
};
const titles = (smiles: string) => explain("name", subject(smiles), "en", "current").map((s) => s.title);

describe("nitrogen compounds", () => {
  it("has complete texts on every tab, in both languages", () => {
    const rows = REFERENCE.filter(([smiles, en]) => /N|n/.test(smiles) && /amid|nitril|amino|cyano/.test(en));
    expect(rows.length).toBeGreaterThan(20);
    for (const [smiles] of rows)
      for (const lang of ["en", "de"] as const)
        for (const tab of TABS)
          for (const step of explain(tab, subject(smiles), lang, "current")) {
            for (const text of [step.title, step.rule, step.example]) expect(text, `${smiles} ${tab} ${step.id}`).toMatch(/\S/);
            expect(JSON.stringify(step), smiles).not.toMatch(/undefined|NaN|\[object/);
            if (step.question) expect(step.question.answer, `${smiles} ${step.id}`).toBeGreaterThanOrEqual(0);
          }
  });

  it.each([
    ["CNc1ccccc1C(=O)O", "NHCH3"],
    ["CN(C)c1ccc(C=O)cc1", "N(CH3)2"],
    ["CCN(C)CC(=O)O", "N(C2H5)(CH3)"],
  ])("%s has the side group –%s", (smiles, formula) => {
    const { g, name } = subject(smiles);
    const p = name!.prefixes[0];
    expect(groupFormula(g, p.atoms, p.amino!.map((x) => x.atoms))).toBe(formula);
  });
});

describe("analyse", () => {
  it.each([
    ["CCCC", "alkane", [], 0, "CnH2n+2"],
    ["C1CCCCC1", "cycloalkane", [], 1, "CnH2n"],
    ["CC=C(C)C", "alkene", [], 1, "CnH2n"],
    ["C1=CCCCC1", "cycloalkene", [], 2, "CnH2n-2"],
    ["CC#C", "alkyne", [], 2, "CnH2n-2"],
    ["C=CC#C", "enyne", [], 3, null],
    ["Cc1ccccc1", "arene", [], 4, "CnH2n-6"],
    ["CCO", "alkane", ["alcohol"], 0, "CnH2n+2"],
    ["Oc1ccccc1", "arene", ["phenol"], 4, "CnH2n-6"],
    ["CC(Cl)C", "alkane", ["halo"], 0, "CnH2n+2"],
    ["C[N+](=O)[O-]", "alkane", ["nitro"], 1, null],
    ["CC(O)=O", "alkane", ["acid"], 1, "CnH2n"],
    ["CCOC(C)=O", "alkane", ["ester"], 1, "CnH2n"],
    ["CC=O", "alkane", ["aldehyde"], 1, "CnH2n"],
    ["CC(C)=O", "alkane", ["ketone"], 1, "CnH2n"],
    ["COC", "alkane", ["ether"], 0, "CnH2n+2"],
    ["CN", "alkane", ["amine"], 0, null],
  ])("%s", (smiles, skeleton, classes, dbe, general) => {
    const a = analyse(graphFromSmiles(rdkit, smiles)!);
    expect([a.skeleton, a.classes, a.dbe, a.general]).toEqual([skeleton, classes, dbe, general]);
  });

  it("lists a structure under its highest class, or under 'other' when it has no name", () => {
    expect(family(analyse(graphFromSmiles(rdkit, "OCCCl")!), true)).toBe("alcohol");
    expect(family(analyse(graphFromSmiles(rdkit, "CC=CC")!), true)).toBe("alkene");
    expect(family(analyse(graphFromSmiles(rdkit, "COC")!), false)).toBe("other");
    expect(family(analyse(graphFromSmiles(rdkit, "OC1CCNCC1")!), true)).toBe("heterocycle");
  });
});

describe("explain", () => {
  it("follows the decisions of the namer on the Name tab", () => {
    expect(titles("CCCC")).toEqual(["Find the parent chain", "Put the name together"]);
    expect(titles("CC=C(C)C")).toEqual(["Find the parent chain", "Number the parent chain", "Name the double and triple bonds", "Name the side groups", "Put the name together"]);
    expect(titles("CC(C)C(C)(C)CCl")).toEqual([
      "Find the parent chain",
      "Number the parent chain",
      "Name the side groups",
      "Count equal side groups",
      "Order the side groups by alphabet",
      "Put the name together",
    ]);
    expect(titles("C/C=C/CO")).toEqual(["Find the principal group", "Find the parent chain", "Number the parent chain", "Name the double and triple bonds", "Find the form at the double bond: E or Z", "Put the name together"]);
    expect(titles("Cc1ccccc1O")[0]).toBe("Find the principal group");
    expect(titles("C1=COCC1")).toEqual([]); // no name yet: the panel says so
    expect(titles("CC1CCCO1")).toEqual(["Find the parent ring", "Number the ring", "Name the side groups", "Put the name together"]);
    expect(titles("CC1CC2CCC1C2")[0]).toBe("Find the parent ring system");
  });

  it("gives every step a rule, an example for this compound, and atoms to mark", () => {
    const steps = explain("name", subject("CC=C(C)C"), "en", "current");
    expect(steps.map((s) => s.example)).toEqual([
      // either methyl group on C2 can end the chain
      "The parent chain has 4 carbon atoms. Its stem is “but”. More than one chain fits here. The next steps decide between them, or they give the same name.",
      "Locants with this numbering: double and triple bonds: 2; side groups: 2. Numbering from the other end gives higher numbers, or the same ones.",
      "Double bond starting at C2: “-2-ene”.",
      "Side groups here: methyl on C2.",
      "The name is 2-methylbut-2-ene. In the other name style it is 2-methyl-2-butene.",
    ]);
    expect(steps[0].atoms).toHaveLength(4);
    expect(steps[3].atoms).toHaveLength(1);
    expect(steps.every((s) => s.rule.length > 40 && s.ref)).toBe(true);
  });

  it("writes the steps in German with German names", () => {
    const steps = explain("name", subject("CC(Cl)C(C)(C)C"), "de", "current");
    expect(steps.find((s) => s.id === "substituents")!.example).toBe("Seitengruppen hier: Chlor an C3; Methyl an C2; Methyl an C2.");
    expect(steps.find((s) => s.id === "multipliers")!.example).toBe("Hier: 2 × Methyl: „2,2-Dimethyl“.");
    expect(steps.at(-1)!.example).toBe("Der Name ist 3-Chlor-2,2-dimethylbutan.");
  });

  it("asks a question with one right answer wherever it asks one", () => {
    for (const smiles of ["CC=C(C)C", "C/C=C/CO", "CC(C)C(C)(C)CCl", "Cc1ccccc1O", "C1CCCCC1C", "CC#CC", "Oc1ccc(cc1)-c1ccc(Cl)cc1", "Oc1ccc(cc1)-c1ccc(O)cc1", "C1CCCCC1C1CCCCC1"])
      for (const lang of ["en", "de"] as const)
        for (const tab of TABS)
          for (const step of explain(tab, subject(smiles), lang, "current")) {
            if (!step.question) continue;
            const { choices, answer } = step.question;
            expect(choices.length, `${smiles} ${tab} ${step.id}`).toBeGreaterThan(1);
            expect(new Set(choices).size).toBe(choices.length);
            expect(answer).toBeGreaterThanOrEqual(0);
          }
    const parent = explain("name", subject("CC=C(C)C"), "en", "current")[0].question!;
    expect(parent.choices[parent.answer]).toBe("4");
    const stereo = explain("name", subject("C/C=C/CO"), "en", "current").find((s) => s.id === "stereo")!.question!;
    expect(stereo.choices[stereo.answer]).toBe("On opposite sides (E)");
  });

  it("explains a ring assembly with primed locants", () => {
    const steps = explain("name", subject("Oc1ccc(cc1)-c1ccc(Cl)cc1"), "en", "current");
    expect(steps.find((s) => s.id === "parent")!.title).toBe("Find the parent ring assembly");
    expect(steps.find((s) => s.id === "numbering")!.example).toContain("4′");
    const backbone = explain("displayed", subject("Clc1ccc(cc1)-c1ccc(Cl)cc1"), "en", "current").find((s) => s.id === "backbone")!;
    expect(backbone.example).toBe("Here: two rings of 6 carbon atoms each, joined by one bond, with side groups on C4,4′.");
    // a primed principal group marks the atoms of both –OH groups
    const diol = explain("name", subject("Oc1ccc(cc1)-c1ccc(O)cc1"), "en", "current").find((s) => s.id === "principal-group")!;
    expect(diol.atoms).toHaveLength(4);
    expect(fromNameSteps(subject("Oc1ccc(cc1)-c1ccc(Cl)cc1"), "en", "current").map((s) => s.example)).toEqual([
      "Parts of this name: 4′-chloro | [1,1′-biphenyl]-4-ol.",
      "Here: two rings of 6 carbon atoms each, joined by one bond.",
      "Here: the three double bonds of each benzene ring.",
      "Here: chloro on C4′; –OH group on C4.",
      "Result: C12H9ClO.",
    ]);
  });

  it("explains each of the other formats", () => {
    const s = subject("CCC(C)C");
    expect(explain("molecular", s, "en", "current").map((x) => x.example)).toEqual(["This molecule has 5 C, 12 H.", "The molecular formula is C5H12."]);
    expect(explain("condensed", s, "en", "current").map((x) => x.example)).toEqual(["Along the chain: CH3, CH, CH2, CH3.", "Side groups here: (CH3).", "The condensed formula is CH3–CH(CH3)–CH2–CH3."]);
    expect(explain("displayed", s, "en", "current").at(-1)!.example).toBe("Check: 5 C, 12 H, as in C5H12.");
    expect(explain("skeletal", s, "en", "current")[1].example).toBe("Here: 12 hydrogen atoms on carbon are not drawn.");
    expect(explain("analysis", s, "en", "current")[2].example).toBe("Here: (2·5 + 2 − 12) / 2 = 0.");
    expect(explain("condensed", subject("C1CCCCC1"), "en", "current").map((x) => x.id)).toEqual(["ring"]);
  });

  it("explains the way from a name to its structure", () => {
    const steps = fromNameSteps(subject("CC=C(C)C"), "en", "current");
    expect(steps.map((s) => s.example)).toEqual([
      "Parts of this name: 2-methyl | but | -2-ene.",
      "Here: 4 carbon atoms in a chain.",
      "Double bond starting at C2: “-2-ene”.",
      "Here: methyl on C2.",
      "Result: C5H10.",
    ]);
    expect(fromNameSteps(subject("CC(C)O"), "de", "older")[0].example).toBe("Teile dieses Namens: 2-Prop | anol.");
  });
});
