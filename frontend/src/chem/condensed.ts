// Condensed structural formula (§3), written along the parent chain of the name: CH3–CH(CH3)–CH2–CH3.
// Each piece keeps its role, so the text is coloured like the name and the drawing (§4.7).
import { neighbours, type Graph } from "./graph";
import type { NameNode } from "./naming/namer";
import type { Segment } from "./names/render";

export type Piece = Pick<Segment, "text" | "role">;

const HALOGEN = /^(F|Cl|Br|I)$/;
const BOND = ["", "–", "=", "≡"];

/**
 * `name`: the name of the structure, or null for a structure without a name (written along its longest chain).
 * Returns null for a structure with a ring: a ring cannot be written on one line.
 */
export function condensedFormula(g: Graph, name: NameNode | null): Piece[] | null {
  if (g.rings.length) return null;
  const side = new Set(name?.prefixes.flatMap((p) => p.atoms));
  const role = (atom: number): Piece["role"] => (side.has(atom) ? "substituent" : "parent");
  const count = (n: number) => (n > 1 ? String(n) : "");
  const isHalogen = (atom: number) => HALOGEN.test(g.atoms[atom].el);
  const away = (u: number, from: number) => neighbours(g, u).filter((k) => k.atom !== from);
  /** the longest path that starts at u and leads away from `from` */
  const longest = (u: number, from: number): number[] => {
    let best: number[] = [];
    for (const k of away(u, from)) {
      const path = longest(k.atom, u);
      if (path.length > best.length) best = path;
    }
    return [u, ...best];
  };

  const spine = name ? [...name.atoms] : longest(longest(0, -1).at(-1)!, -1);
  // a group on carbon 1 reads better at the end of the line: CH3–CH2–OH
  // The same holds for a chain that starts with another element: CH3–CH2–CH=O
  const untidy = (atom: number) => g.atoms[atom].el !== "C" || neighbours(g, atom).some((k) => !spine.includes(k.atom));
  if (untidy(spine[0]) && !untidy(spine.at(-1)!)) spine.reverse();

  /** `at`: the position of u on the spine, or -1 inside a side group */
  const write = (u: number, from: number, at: number): Piece[] => {
    const { el, h, charge } = g.atoms[u];
    let rest = away(u, from);
    const hs = h ? `H${count(h)}` : "";
    let text = from < 0 && el !== "C" ? hs + el : el + hs; // HO–CH2–… at the start of the line
    if (el === "N" && charge > 0) {
      // a nitro group is written NO2
      const oxygens = rest.filter((k) => g.atoms[k.atom].el === "O");
      text += `O${count(oxygens.length)}`;
      rest = rest.filter((k) => !oxygens.includes(k));
    }
    const out: Piece[] = [{ text, role: role(u) }];

    let next = at >= 0 ? spine[at + 1] : undefined;
    if (next === undefined) {
      // past the spine the line follows the one longest branch; equal branches all go in parentheses: CH(CH3)2
      const others = rest.filter((k) => !isHalogen(k.atom));
      const lengths = others.map((k) => longest(k.atom, u).length);
      const max = Math.max(...lengths);
      if (lengths.filter((n) => n === max).length === 1) next = others[lengths.indexOf(max)].atom;
    }
    const attached = rest.filter((k) => k.atom !== next);

    // halogens join their carbon directly: CHCl2
    const halogens = attached.filter((k) => isHalogen(k.atom));
    for (const symbol of [...new Set(halogens.map((k) => g.atoms[k.atom].el))].sort()) {
      const same = halogens.filter((k) => g.atoms[k.atom].el === symbol);
      out.push({ text: symbol + count(same.length), role: role(same[0].atom) });
    }
    // every other group goes in parentheses; equal groups are counted: C(CH3)2
    const groups = attached
      .filter((k) => !isHalogen(k.atom))
      .sort((a, b) => g.bonds[b.bond].order - g.bonds[a.bond].order) // C(=O)(OH), C(=O)(NH2)
      .map((k) => {
        const order = g.bonds[k.bond].order;
        const inner = write(k.atom, u, -1).map((p) => p.text).join("");
        return { atom: k.atom, text: (order > 1 ? BOND[order] : "") + inner };
      });
    for (const groupText of new Set(groups.map((b) => b.text))) {
      const same = groups.filter((b) => b.text === groupText);
      out.push({ text: `(${groupText})${count(same.length)}`, role: role(same[0].atom) });
    }

    if (next !== undefined) {
      const bond = rest.find((k) => k.atom === next)!.bond;
      const onSpine = at >= 0 && spine[at + 1] === next;
      out.push({ text: BOND[g.bonds[bond].order], role: role(next) }, ...write(next, u, onSpine ? at + 1 : -1));
    }
    return out;
  };
  return write(spine[0], -1, 0);
}
