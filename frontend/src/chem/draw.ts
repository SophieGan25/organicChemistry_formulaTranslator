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
 * `displayed`: draw the displayed formula (§3), with every atom and every bond; the default is the skeletal formula.
 * `focus`: only these atoms are marked (the step being explained, §4.5); the default is every atom.
 * `locants`: atoms with the locant each is drawn as (1, 2, 3 …, 1′ in a ring assembly).
 */
export interface DrawOptions {
  displayed?: boolean;
  focus?: number[];
  locants?: [atom: number, locant: string][];
}

export function structureSvg(
  rdkit: RDKitModule,
  smiles: string,
  segments: Segment[] | null,
  width: number,
  height: number,
  { displayed = false, focus, locants }: DrawOptions = {},
): string {
  const mol = rdkit.get_mol(smiles);
  if (!mol) return "";
  try {
    if (!mol.is_valid()) return "";
    if (displayed) {
      mol.set_new_coords(); // lay the carbon skeleton out first, so it lies as in the skeletal formula
      mol.add_hs_in_place(); // each hydrogen becomes an atom of its own, numbered after the other atoms
    }
    const m = (JSON.parse(mol.get_json()) as { molecules: { atoms: { z?: number }[]; bonds: { atoms: [number, number] }[] }[] }).molecules[0];
    const details: Record<string, unknown> = {
      width,
      height,
      clearBackground: false, // no background rectangle: the white card behind the drawing shows
      atomColourPalette: PALETTE,
      bondLineWidth: 2,
      fixedBondLength: width / 8, // one bond length for every structure, so a row of drawings looks even
      padding: 0.12,
    };
    // RDKit writes no letter for a carbon in a chain; a displayed formula shows every C (z is left out for carbon)
    if (displayed) details.atomLabels = Object.fromEntries(m.atoms.flatMap((a, i) => (a.z === undefined ? [[i, "C"]] : [])));
    if (locants) details.atomLabels = { ...(details.atomLabels as object), ...Object.fromEntries(locants.map(([a, l]) => [a, displayed ? `C<sub>${l}</sub>` : l])) };
    if (segments) {
      // atoms no segment lists (the O of an -ol) belong to the parent part of the name
      const roles: Role[] = m.atoms.map(() => "parent");
      for (const s of segments) if (s.role === "substituent") for (const a of s.atoms) roles[a] = "substituent";
      // a hydrogen takes the colour of the atom it is bound to (§4.7)
      for (const { atoms: [a, b] } of m.bonds) {
        if (m.atoms[a].z === 1) roles[a] = roles[b];
        if (m.atoms[b].z === 1) roles[b] = roles[a];
      }
      // the bond that holds a side group is drawn as part of that group
      const bondRole = (b: { atoms: [number, number] }): Role =>
        roles[b.atoms[0]] === "substituent" || roles[b.atoms[1]] === "substituent" ? "substituent" : "parent";
      // a hydrogen is in focus with the atom it is bound to
      const marked = (a: number) => !focus || focus.includes(a) || (m.atoms[a].z === 1 && m.bonds.some((b) => b.atoms.includes(a) && b.atoms.some((x) => x !== a && focus.includes(x))));
      Object.assign(details, {
        atoms: m.atoms.map((_, i) => i).filter(marked),
        bonds: m.bonds.map((_, i) => i).filter((i) => m.bonds[i].atoms.every(marked)),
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
