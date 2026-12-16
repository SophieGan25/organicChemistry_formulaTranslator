// The Kekulé structures of an aromatic compound: the same atoms, with the double bonds of the rings in other places.
import type { Bond, Graph } from "./graph";

const MAX_FORMS = 64;

/**
 * Every way to place the aromatic double bonds, as full bond lists. The first one is the form the graph holds.
 * A ring in which an O, N or S atom gives a lone pair (furan, pyrrole) has one form without charges.
 */
export function kekuleForms(g: Graph): Bond[][] {
  const aromatic = g.bonds.flatMap((b, i) => (g.aromaticAtoms.has(b.a) && g.aromaticAtoms.has(b.b) && g.rings.some((r) => r.includes(b.a) && r.includes(b.b)) ? [i] : []));
  const given = aromatic.filter((i) => g.bonds[i].order === 2);
  // each of these atoms takes part in exactly one aromatic double bond, in every form
  const atoms = given.flatMap((i) => [g.bonds[i].a, g.bonds[i].b]);
  const forms: number[][] = [];
  const place = (open: number[], chosen: number[]) => {
    if (forms.length >= MAX_FORMS) return;
    if (!open.length) return void forms.push(chosen);
    const [a] = open;
    for (const i of aromatic) {
      const b = g.bonds[i];
      const other = b.a === a ? b.b : b.b === a ? b.a : -1;
      if (open.includes(other)) place(open.filter((x) => x !== a && x !== other), [...chosen, i]);
    }
  };
  if (given.length) place(atoms, []);
  const same = (form: number[]) => form.filter((i) => given.includes(i)).length;
  // the form that moves the most double bonds comes right after the given one
  const others = forms.filter((f) => same(f) < given.length).sort((x, y) => same(x) - same(y));
  return [given, ...others].map((form) => g.bonds.map((b, i) => (aromatic.includes(i) ? { ...b, order: form.includes(i) ? 2 : 1 } : b)));
}
