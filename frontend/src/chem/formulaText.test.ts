import { expect, it } from "vitest";
import { formulaParts, plainCounts, subscript } from "./formulaText";

const marked = (text: string) => formulaParts(text).map((p) => (p.sub ? `_${p.text}_` : p.text)).join("");

it.each([
  ["Write CH3 at an end, CH2 inside.", "Write CH_3_ at an end, CH_2_ inside."],
  ["The formula is C12H22O11.", "The formula is C_12_H_22_O_11_."],
  ["CH3–CH(CH3)–CH2–CH3", "CH_3_–CH(CH_3_)–CH_2_–CH_3_"],
  ["Side groups here: (CH3)2.", "Side groups here: (CH_3_)_2_."],
  ["eine NO2-Gruppe (–NH2)", "eine NO_2_-Gruppe (–NH_2_)"],
  ["CnH2n+2, CnH2n, CnH2n−2", "C_n_H_2n+2_, C_n_H_2n_, C_n_H_2n−2_"],
])("%s", (text, want) => expect(marked(text)).toBe(want));

it.each(["methyl on C2", "the double bond C2=C3", "side groups on C4,4′.", "2-methylbut-2-ene", "(2·5 + 2 − 12) / 2 = 0", "(2E,4Z)-hexa-2,4-diene", "1H-pyrrole", "5 C, 12 H", "13 × Alkane", "P-44.1"])("leaves %s alone", (text) =>
  expect(marked(text)).toBe(text),
);

it("turns counts into subscripts and back", () => {
  expect(subscript("C8H9NO2")).toBe("C₈H₉NO₂");
  expect(subscript("C₁2H")).toBe("C₁₂H");
  expect(plainCounts("C₈H₉NO₂")).toBe("C8H9NO2");
});
