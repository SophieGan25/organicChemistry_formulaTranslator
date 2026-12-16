import { describe, expect, it } from "vitest";
import { cardSvg, fileName } from "./export";
import { subscript } from "../formulaText";

describe("export", () => {
  it("names the file after the compound and the day", () => {
    expect(fileName("2-methylbut-2-ene", "png", new Date("2026-11-27T10:00:00Z"))).toBe("2-methylbut-2-ene_2026-11-27.png");
    expect(fileName("C/C=C\\C", "svg", new Date("2026-11-27T10:00:00Z"))).toBe("C_C=C_C_2026-11-27.svg");
  });

  it("marks the counts of a formula, and no locants", () => {
    expect(subscript("CH3–C(CH3)2–CH2Cl")).toBe("CH₃–C(CH₃)₂–CH₂Cl");
    expect(subscript("C10H22")).toBe("C₁₀H₂₂");
  });

  it("puts the drawing, the coloured name, the formulas and the notes into one SVG", () => {
    const svg = cardSvg({
      drawing: "<?xml version='1.0' encoding='iso-8859-1'?>\n<svg version='1.1' width='440px' height='300px' viewBox='0 0 440 300'><path d='M 1,2 L 3,4'/></svg>",
      drawingSize: [440, 300],
      title: [
        { text: "2-methyl", role: "substituent" },
        { text: "but-2-ene", role: "parent" },
      ],
      lines: [["Molecular formula", subscript("C5H10")]],
      notes: ["E = entgegen (opposite): a < b & c"],
    });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="720"')).toBe(true);
    expect(svg).not.toContain("<?xml");
    expect(svg).toContain('<svg x="140" y="84" version=');
    // §4.7: the main chain is blue and bold, a side group is orange and underlined
    expect(svg).toContain('<tspan fill="#8F5E00" text-decoration="underline">2-methyl</tspan><tspan fill="#0072B2" font-weight="700">but-2-ene</tspan>');
    expect(svg).toContain('C<tspan dy="5" font-size="70%">5</tspan>');
    expect(svg).toContain("a &lt; b &amp; c");
  });
});
