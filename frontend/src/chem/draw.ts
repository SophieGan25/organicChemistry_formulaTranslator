// Draws a structure as SVG with RDKit.js. The two roles of the name are marked as in §4.7:
// main chain blue, side groups orange. The lines stay dark, so the drawing reads without colour too.
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import type { Segment } from "./names/render";

type Role = Segment["role"];

const INK = [0.086, 0.098, 0.114]; // #16191d, the page's text colour
// Okabe–Ito blue #0072B2 at 30% and orange #E69F00 at 50% on white: light enough for the bond lines on top.
// Mixed here and not see-through, because see-through marks turn darker where a bond mark and an atom mark overlap.
const MARK: Record<Role, number[]> = { parent: [0.7, 0.834, 0.909], substituent: [0.951, 0.812, 0.5] };
// RDKit colours O, N and the halogens by default (red and green among them); every label is ink here
const PALETTE = Object.fromEntries([-1, 0, 1, 6, 7, 8, 9, 17, 35, 53].map((z) => [z, INK]));

/**
 * `segments`: the rendered name of the structure, or null for a structure without a name (drawn unmarked).
 * The atom numbers in the segments are those of the molecule RDKit builds from `smiles`.
 */
export function structureSvg(rdkit: RDKitModule, smiles: string, segments: Segment[] | null, width: number, height: number): string {
  const mol = rdkit.get_mol(smiles);
  if (!mol) return "";
  try {
    if (!mol.is_valid()) return "";
    const m = (JSON.parse(mol.get_json()) as { molecules: { atoms: unknown[]; bonds: { atoms: [number, number] }[] }[] }).molecules[0];
    const details: Record<string, unknown> = {
      width,
      height,
      clearBackground: false, // no background rectangle: the white card behind the drawing shows
      atomColourPalette: PALETTE,
      bondLineWidth: 2,
      fixedBondLength: width / 8, // one bond length for every structure, so a row of drawings looks even
      padding: 0.12,
    };
    if (segments) {
      // atoms no segment lists (the O of an -ol) belong to the parent part of the name
      const roles: Role[] = m.atoms.map(() => "parent");
      for (const s of segments) if (s.role === "substituent") for (const a of s.atoms) roles[a] = "substituent";
      // the bond that holds a side group is drawn as part of that group
      const bondRole = (b: { atoms: [number, number] }): Role =>
        roles[b.atoms[0]] === "substituent" || roles[b.atoms[1]] === "substituent" ? "substituent" : "parent";
      Object.assign(details, {
        atoms: m.atoms.map((_, i) => i),
        bonds: m.bonds.map((_, i) => i),
        highlightAtomColors: Object.fromEntries(roles.map((r, i) => [i, MARK[r]])),
        highlightBondColors: Object.fromEntries(m.bonds.map((b, i) => [i, MARK[bondRole(b)]])),
        highlightBondWidthMultiplier: 12,
        highlightRadius: 0.25,
      });
    }
    return mol.get_svg_with_highlights(JSON.stringify(details));
  } finally {
    mol.delete();
  }
}
