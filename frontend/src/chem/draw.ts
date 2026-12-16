// Draws a structure as SVG with RDKit.js. The two roles of the name are marked as in §4.7:
// main chain blue, side groups orange. The lines stay dark, so the drawing reads without colour too.
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import type { Bond } from "./graph";
import { lonePairs } from "./lonePairs";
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
 * `bonds`: another Kekulé structure of the same compound (resonance.ts), drawn with every atom in the same place.
 * `locants`: atoms with the locant each is drawn as (1, 2, 3 …, 1′ in a ring assembly).
 */
export interface DrawOptions {
  displayed?: boolean;
  focus?: number[];
  bonds?: Bond[];
  locants?: [atom: number, locant: string][];
}

export function structureSvg(
  rdkit: RDKitModule,
  smiles: string,
  segments: Segment[] | null,
  width: number,
  height: number,
  { displayed = false, focus, bonds, locants }: DrawOptions = {},
): string {
  let mol = rdkit.get_mol(smiles);
  if (!mol) return "";
  try {
    if (!mol.is_valid()) return "";
    if (displayed) {
      mol.set_new_coords(); // lay the carbon skeleton out first, so it lies as in the skeletal formula
      mol.add_hs_in_place(); // each hydrogen becomes an atom of its own, numbered after the other atoms
    }
    if (bonds) {
      if (!displayed) mol.set_new_coords();
      // not sanitized: RDKit would put the double bonds back into the places it prefers
      const other = rdkit.get_mol(withOrders(mol.get_molblock(), bonds), JSON.stringify({ sanitize: false, removeHs: false }));
      if (!other) return "";
      mol.delete();
      mol = other;
    }
    const m = (JSON.parse(mol.get_json()) as { molecules: Molecule[] }).molecules[0];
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
    const svg = mol.get_svg_with_highlights(JSON.stringify(details));
    return displayed ? withLonePairs(svg, m) : svg;
  } finally {
    mol.delete();
  }
}

/** what RDKit leaves out of its JSON is the default: carbon, no charge, a single bond */
interface Molecule {
  atoms: { z?: number; chg?: number }[];
  bonds: { atoms: [number, number]; bo?: number }[];
}

/** The molblock (V2000: three characters per column) with the bond orders of `bonds`. */
function withOrders(molblock: string, bonds: Bond[]): string {
  const orders = new Map(bonds.flatMap((b) => [[`${b.a},${b.b}`, b.order] as const, [`${b.b},${b.a}`, b.order] as const]));
  const lines = molblock.split("\n");
  const first = 4 + Number(lines[3].slice(0, 3));
  const count = Number(lines[3].slice(3, 6));
  for (let i = first; i < first + count; i++) {
    const order = orders.get(`${Number(lines[i].slice(0, 3)) - 1},${Number(lines[i].slice(3, 6)) - 1}`); // none: a bond to a hydrogen
    if (order) lines[i] = `${lines[i].slice(0, 6)}${String(order).padStart(3)}${lines[i].slice(9)}`;
  }
  return lines.join("\n");
}

const ELEMENT: Record<number, string> = { 7: "N", 8: "O", 9: "F", 17: "Cl", 35: "Br", 53: "I" }; // the elements that have lone pairs here

/** Adds each lone pair as a short line beside the symbol, in the widest gap between the bonds, as German textbooks draw it. */
function withLonePairs(svg: string, m: Molecule): string {
  /** the box around each letter of an atom's label, in the order of the letters */
  const letters = m.atoms.map(() => [] as [number, number, number, number][]);
  for (const [, atom, d] of svg.matchAll(/<path class='atom-(\d+)' d='([^']*)'/g)) {
    const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0);
    const ys = n.filter((_, i) => i % 2 === 1);
    letters[Number(atom)]?.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
  }
  const box = (parts: [number, number, number, number][]) => {
    const [x0, y0, x1, y1] = [0, 1, 2, 3].map((k) => (k < 2 ? Math.min : Math.max)(...parts.map((p) => p[k])));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2 };
  };
  const symbol = m.atoms.map(({ z = 6 }, i) => (letters[i].length ? box(letters[i].slice(0, ELEMENT[z]?.length ?? 1)) : null));
  const lines: string[] = [];
  m.atoms.forEach(({ z = 6, chg = 0 }, a) => {
    const at = symbol[a];
    const pairs = lonePairs(ELEMENT[z] ?? "", chg, m.bonds.reduce((sum, b) => sum + (b.atoms.includes(a) ? (b.bo ?? 1) : 0), 0));
    if (!pairs || !at) return;
    const angle = (to: { x: number; y: number }) => Math.atan2(to.y - at.y, to.x - at.x);
    const taken = m.bonds.flatMap((b) => (b.atoms.includes(a) ? [symbol[b.atoms[0] === a ? b.atoms[1] : b.atoms[0]]] : [])).flatMap((s) => (s ? [angle(s)] : []));
    const charge = letters[a].slice(ELEMENT[m.atoms[a].z ?? 6].length);
    if (charge.length) taken.push(angle(box(charge)));
    taken.sort((x, y) => x - y);
    const gaps = taken.map((from, i) => ({ from, size: (i + 1 < taken.length ? taken[i + 1] : taken[0] + 2 * Math.PI) - from, pairs: 0 }));
    if (!gaps.length) gaps.push({ from: -Math.PI / 2, size: 2 * Math.PI, pairs: 0 });
    for (let k = 0; k < pairs; k++) gaps.reduce((best, g) => (g.size / (g.pairs + 1) > best.size / (best.pairs + 1) + 1e-6 ? g : best)).pairs++;
    for (const g of gaps)
      for (let k = 1; k <= g.pairs; k++) {
        const t = g.from + (g.size * k) / (g.pairs + 1);
        const [cos, sin] = [Math.cos(t), Math.sin(t)];
        const r = Math.hypot(at.w * cos, at.h * sin) + at.h * 0.75; // clear of the letter: a line close to it reads as the letter I
        const half = at.h * 0.8;
        const [x, y] = [at.x + r * cos, at.y + r * sin];
        const p = (v: number) => v.toFixed(1);
        lines.push(`<path class='lone-pair on-${a}' d='M ${p(x - half * sin)},${p(y + half * cos)} L ${p(x + half * sin)},${p(y - half * cos)}' style='fill:none;stroke:#16191D;stroke-width:2.0px;stroke-linecap:round' />`);
      }
  });
  return svg.replace("</svg>", `${lines.join("\n")}\n</svg>`);
}
