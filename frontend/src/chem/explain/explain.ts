// Builds the steps of the Explanation panel (§4.5) for one structure and one output format.
// The Name tab follows the decisions the namer recorded; the other tabs follow the drawing rules of their format.
import type { Analysis } from "../analysis/analyse";
import type { Piece } from "../condensed";
import { neighbours, type Graph } from "../graph";
import { lonePairs } from "../lonePairs";
import { atomAt, locantText, nameText, parentStem, prefixName, renderName, type NameStyle } from "../names/render";
import { COMPLEX_MULTIPLIERS, MULTIPLIERS, SIMPLE_PREFIX, STEMS, WORDS, type Lang } from "../names/tables";
import type { NameNode, Prefix, Step, SuffixKind } from "../naming/namer";
import { EXPLAIN } from "./texts";

export const TABS = ["name", "molecular", "condensed", "displayed", "skeletal", "analysis"] as const;
export type Tab = (typeof TABS)[number];

/** "Try it first" (§4.5): a question the user answers before the example part is shown */
export interface Question {
  text: string;
  choices: string[];
  answer: number;
}
export interface ExplainStep {
  id: string;
  title: string;
  /** the method, in a form that works for any compound */
  rule: string;
  /** the rule applied to this compound */
  example: string;
  /** the IUPAC rule (2013 recommendations) */
  ref?: string;
  /** the atoms the example is about: they are marked in the drawing */
  atoms: number[];
  /** the drawing shows the locants of the parent */
  locants?: boolean;
  question?: Question;
}
export interface Subject {
  g: Graph;
  name: NameNode | null;
  steps: Step[];
  analysis: Analysis;
  /** null for a structure with a ring */
  condensed: Piece[] | null;
}

const REFS: Record<Step["id"], string> = {
  "principal-group": "P-41",
  parent: "P-44.1",
  numbering: "P-14.4",
  "multiple-bonds": "P-31.1",
  substituents: "P-29, P-61",
  multipliers: "P-14.2",
  alphabetical: "P-14.5",
  stereo: "P-93.4",
  ester: "P-65.6",
  assemble: "P-16",
};

/** The right answer and up to three wrong ones, in a fixed order that does not give the answer away. */
function ask(text: string, right: string | number, wrong: (string | number)[]): Question {
  const all = [...new Set([right, ...wrong].map(String))].slice(0, 4);
  const numeric = all.every((c) => /^\d+$/.test(c));
  const choices = all.sort((a, b) => (numeric ? Number(a) - Number(b) : a.localeCompare(b)));
  return { text, choices, answer: choices.indexOf(String(right)) };
}

export function explain(tab: Tab, s: Subject, lang: Lang, style: NameStyle): ExplainStep[] {
  const t = EXPLAIN[lang];
  const { g, name, analysis: a } = s;
  const all = g.atoms.map((_, i) => i);
  const carbons = all.filter((i) => g.atoms[i].el === "C");
  const counts = [...a.counts].map(([el, n]) => `${n} ${el}`).join(", ");
  const multiple = [...new Set(g.bonds.filter((b) => b.order > 1 && !(g.aromaticAtoms.has(b.a) && g.aromaticAtoms.has(b.b))).flatMap((b) => [b.a, b.b]))];
  const hetero = all.filter((i) => g.atoms[i].el !== "C");
  const bondsOf = (order: number) => g.bonds.filter((b) => b.order === order && !(g.aromaticAtoms.has(b.a) && g.aromaticAtoms.has(b.b))).length;
  const others = [...a.counts].filter(([el]) => el !== "C" && el !== "H").map(([el, n]) => `${n} ${el}`).join(", ") || t.none;
  const sideLocants = name ? [...new Set(name.prefixes.map((p) => p.locant))].sort((x, y) => x - y).map(locantText).join(",") : "";

  switch (tab) {
    case "name":
      return nameSteps(s, lang, style);
    case "molecular":
      return [
        {
          id: "count",
          ...t.molecular.count,
          example: t.molecular.count.example(counts),
          atoms: all,
          question: ask(t.molecular.count.ask, a.counts.get("H") ?? 0, [1, 2, -2].map((d) => (a.counts.get("H") ?? 0) + d).filter((n) => n >= 0)),
        },
        { id: "write", ...t.molecular.write, example: t.molecular.write.example(a.formula), atoms: all },
      ];
    case "condensed": {
      if (!s.condensed) return [{ id: "ring", ...t.condensed.ring, atoms: g.rings.flat() }];
      const chain = s.condensed.filter((p) => p.role === "parent" && /[A-Za-z]/.test(p.text) && !p.text.startsWith("("));
      const side = s.condensed.filter((p) => p.role === "substituent" && /[A-Za-z]/.test(p.text));
      const parent = name ? name.atoms : all;
      return [
        { id: "atoms", ...t.condensed.atoms, example: t.condensed.atoms.example(chain.map((p) => p.text).join(", ")), atoms: parent, question: ask(t.condensed.atoms.ask, 2, [1, 3, 4]) },
        { id: "groups", ...t.condensed.groups, example: t.condensed.groups.example(side.map((p) => p.text).join(", ")), atoms: name ? name.prefixes.flatMap((p) => p.atoms) : [] },
        { id: "bonds", ...t.condensed.bonds, example: t.condensed.bonds.example(s.condensed.map((p) => p.text).join("")), atoms: all },
      ];
    }
    case "displayed": {
      const b = t.displayed.backbone;
      const lone = t.displayed.lonePairs;
      const paired = new Map<string, { el: string; pairs: number; atoms: number[] }>();
      for (const i of hetero) {
        const { el, charge, h } = g.atoms[i];
        const pairs = lonePairs(el, charge, h + neighbours(g, i).reduce((sum, x) => sum + g.bonds[x.bond].order, 0));
        const same = paired.get(`${el}${pairs}`);
        if (same) same.atoms.push(i);
        else if (pairs) paired.set(`${el}${pairs}`, { el, pairs, atoms: [i] });
      }
      const backbone = !name ? b.plain(a.carbons) : name.assembly ? b.assembly(name.atoms.length / 2, sideLocants) : name.kind === "ring" ? b.ring(name.atoms.length, sideLocants) : b.chain(name.atoms.length, sideLocants);
      return [
        { id: "counts", ...t.displayed.counts, example: t.displayed.counts.example(a.formula, counts), atoms: [] },
        { id: "backbone", title: b.title, rule: b.rule, example: backbone, atoms: carbons },
        { id: "others", ...t.displayed.others, example: t.displayed.others.example(bondsOf(2), bondsOf(3), others), atoms: [...new Set([...multiple, ...hetero])] },
        { id: "hydrogens", ...t.displayed.hydrogens, example: t.displayed.hydrogens.example(counts, a.formula), atoms: all, question: ask(t.displayed.hydrogens.ask, 4, [2, 3, 5]) },
        ...(paired.size
          ? [
              {
                id: "lone-pairs",
                title: lone.title,
                rule: lone.rule,
                example: lone.example([...paired.values()].map((p) => lone.item(p.el, p.atoms.length, p.pairs))),
                atoms: [...paired.values()].flatMap((p) => p.atoms),
                question: ask(lone.ask, 2, [1, 3, 4]),
              },
            ]
          : []),
      ];
    }
    case "skeletal": {
      const hidden = carbons.reduce((sum, i) => sum + g.atoms[i].h, 0);
      const c = t.skeletal.chain;
      return [
        { id: "chain", title: c.title, rule: c.rule, example: c.example(a.carbons), atoms: carbons, question: ask(c.ask, c.choices[0], c.choices.slice(1)) },
        { id: "hydrogens", ...t.skeletal.hydrogens, example: t.skeletal.hydrogens.example(hidden), atoms: carbons.filter((i) => g.atoms[i].h > 0) },
        { id: "others", ...t.skeletal.others, example: t.displayed.others.example(bondsOf(2), bondsOf(3), others), atoms: [...new Set([...multiple, ...hetero])] },
      ];
    }
    case "analysis": {
      const n = (el: string) => a.counts.get(el) ?? 0;
      const calculation = `(2·${n("C")} + 2${a.nitrogens ? ` + ${a.nitrogens}` : ""} − ${n("H")}${a.halogens ? ` − ${a.halogens}` : ""}) / 2`;
      return [
        { id: "elements", ...t.analysis.elements, example: t.analysis.elements.example(a.formula, a.classes.map((c) => t.classes[c]).join(", ")), atoms: hetero },
        {
          id: "bonds",
          ...t.analysis.bonds,
          example: t.analysis.bonds.example(a.doubleCC, a.tripleCC, a.rings, a.aromaticRings, t.types[a.skeleton]),
          atoms: [...new Set([...multiple, ...g.rings.flat()])],
          question: ask(t.analysis.bonds.ask, t.types.alkene, [t.types.alkane, t.types.alkyne, t.types.cycloalkane]),
        },
        { id: "dbe", ...t.analysis.dbe, example: t.analysis.dbe.example(calculation, a.dbe), atoms: [] },
        { id: "general", ...t.analysis.general, example: t.analysis.general.example(a.general, a.general ? t.series[a.general] : ""), atoms: [] },
      ];
    }
  }
}

function nameSteps(s: Subject, lang: Lang, style: NameStyle): ExplainStep[] {
  const { g, name, analysis } = s;
  if (!name) return [];
  const t = EXPLAIN[lang].name;
  const w = WORDS[lang];
  const endings = [w.ane, w.ene, w.yne, w.ol, w.al, w.yl].map((e) => `-${e}`);
  const suffixes = (["ol", "al", "one", "oic", "amine"] as const).map((k) => `-${w[k]}`);
  const n = name.atoms.length;
  const cap = (text: string) => (lang === "de" ? text.replace(/[a-zäöü]/, (c) => c.toUpperCase()) : text);
  const groupName = (p: Prefix) => cap(prefixName(p, lang, style));
  const ends = bondEndings(name, lang);
  const sorted = (xs: number[]) => [...xs].sort((x, y) => x - y);

  return s.steps.map((step): ExplainStep => {
    const base = { id: step.id, ref: REFS[step.id] };
    switch (step.id) {
      case "principal-group":
        return {
          ...base,
          title: t.principal.title,
          rule: t.principal.rule,
          example: t.principal.example(step.locants.length, t.principal.groups[step.kind][step.locants.length === 1 ? 0 : 1], ends.suffix, step.locants.map(locantText).join(",")),
          atoms: suffixAtoms(g, name),
          question: ask(t.principal.ask, `-${w[step.kind]}`, suffixes),
        };
      case "parent": {
        const sizes = [n - 1, n + 1, analysis.carbons, n + 2].filter((x) => x > 0);
        if (step.hetero) return { ...base, title: t.hetero.title, rule: t.hetero.rule, example: t.hetero.example(cap(step.hetero[lang])), atoms: step.atoms, question: ask(t.hetero.ask, n, [n - 1, n + 1, n + 2]) };
        if (step.assembly) return { ...base, ref: "P-28", title: t.assembly.title, rule: t.assembly.rule, example: t.assembly.example(cap(parentStem(name, lang))), atoms: step.atoms, question: ask(t.assembly.ask, n, [n / 2, n + 1, n + 2]) };
        if (step.poly) {
          const p = t[step.poly.kind];
          const example = step.poly.kind === "naphthalene" ? t.naphthalene.example : t[step.poly.kind].example(step.poly.sizes, n, cap(parentStem(name, lang)));
          return { ...base, title: p.title, rule: p.rule, example, atoms: step.atoms, question: ask(p.ask, n, step.poly.kind === "naphthalene" ? [8, 12, 14] : sizes) };
        }
        if (step.aromatic)
          return { ...base, title: t.benzene.title, rule: t.benzene.rule, example: t.benzene.example(name.suffix?.locants.length === 1 && name.suffix.kind in w.retained ? w.retained[name.suffix.kind as keyof typeof w.retained] : null), atoms: step.atoms, question: ask(t.benzene.ask, 6, [5, 7, 8]) };
        if (step.kind === "ring")
          return { ...base, title: t.ring.title, rule: t.ring.rule, example: t.ring.example(n, STEMS[n]), atoms: step.atoms, question: ask(t.ring.ask, n, sizes) };
        return { ...base, title: t.chain.title, rule: t.chain.rule, example: t.chain.example(n, STEMS[n], step.choices > 1), atoms: step.atoms, question: ask(t.chain.ask, n, sizes) };
      }
      case "numbering": {
        const features = {
          suffix: name.suffix?.locants ?? [],
          multiple: sorted([...name.double, ...name.triple]),
          groups: sorted(name.prefixes.map((p) => p.locant).filter((l) => l > 0)),
        };
        const present = (["suffix", "multiple", "groups"] as const).filter((k) => features[k].length);
        const first = present[0];
        return {
          ...base,
          title: t.numbering.title(name.kind === "ring"),
          rule: name.hetero ? t.hetero.numbering : name.assembly ? t.assembly.numbering : name.poly ? t[name.poly.kind].numbering : t.numbering.rule,
          example: t.numbering.example(present.map((k) => `${t.numbering.labels[k]}: ${features[k].map(locantText).join(",")}`)),
          atoms: step.atoms,
          locants: true,
          question: ask(t.numbering.ask[first], locantText(features[first][0]), [1, 2, 3, 4]),
        };
      }
      case "multiple-bonds":
        return {
          ...base,
          title: t.multiple.title,
          rule: t.multiple.rule,
          example: [
            step.double.length ? t.multiple.double(step.double.length, step.double.join(","), ends.double) : "",
            step.triple.length ? t.multiple.triple(step.triple.length, step.triple.join(","), ends.triple) : "",
          ]
            .filter(Boolean)
            .join(" "),
          atoms: [...step.double, ...step.triple].flatMap((l) => [name.atoms[l - 1], name.atoms[l % n]]),
          question: step.double.length ? ask(t.multiple.ask.double, endings[1], [endings[0], endings[2], endings[3]]) : ask(t.multiple.ask.triple, endings[2], [endings[0], endings[1], endings[3]]),
        };
      case "substituents": {
        const first = step.items[0];
        const pool = [STEMS[1] + w.yl, STEMS[2] + w.yl, STEMS[3] + w.yl, SIMPLE_PREFIX.chloro[lang], SIMPLE_PREFIX.bromo[lang], SIMPLE_PREFIX.hydroxy[lang]].map(cap);
        return {
          ...base,
          title: t.groups.title,
          rule: t.groups.rule,
          example: t.groups.example(step.items.map((p) => t.groups.item(groupName(p), locantText(p.locant)))),
          atoms: step.items.flatMap((p) => p.atoms),
          question: ask(t.groups.ask(locantText(first.locant)), groupName(first), pool),
        };
      }
      case "multipliers": {
        const kinds = new Map<string, Prefix[]>();
        for (const p of name.prefixes) kinds.set(groupName(p), [...(kinds.get(groupName(p)) ?? []), p]);
        const repeated = [...kinds].filter(([, ps]) => ps.length > 1);
        const prefix = (kind: string, count: number) => cap((kind.startsWith("(") ? COMPLEX_MULTIPLIERS : MULTIPLIERS)[count] ?? "");
        const [kind, ps] = repeated[0];
        return {
          ...base,
          title: t.multipliers.title,
          rule: t.multipliers.rule,
          example: t.multipliers.example(
            repeated.map(([k, group]) => t.multipliers.item(group.length, k, `${group.map((p) => locantText(p.locant)).join(",")}-${prefix(k, group.length)}${k.toLowerCase()}`)),
          ),
          atoms: repeated.flatMap(([, group]) => group.flatMap((p) => p.atoms)),
          question: ask(`${t.multipliers.ask(ps.length)}`, `${prefix(kind, ps.length)}-`, [2, 3, 4, 5].map((c) => `${prefix(kind, c)}-`)),
        };
      }
      case "alphabetical": {
        const names = [...new Set(name.prefixes.map(groupName))];
        return { ...base, title: t.alphabetical.title, rule: t.alphabetical.rule, example: t.alphabetical.example(names), atoms: name.prefixes.flatMap((p) => p.atoms), question: ask(t.alphabetical.ask, names[0], names.slice(1)) };
      }
      case "stereo": {
        const first = step.items[0];
        return {
          ...base,
          title: t.stereo.title,
          rule: t.stereo.rule,
          example: step.items.map((i) => t.stereo.item(i.locant, i.locant + 1, i.ez)).join(" "),
          atoms: step.items.flatMap((i) => [name.atoms[i.locant - 1], name.atoms[i.locant]]),
          question: { text: t.stereo.ask(first.locant, first.locant + 1), choices: [t.stereo.choices.Z, t.stereo.choices.E], answer: first.ez === "Z" ? 0 : 1 },
        };
      }
      case "ester":
        return { ...base, title: t.ester.title, rule: t.ester.rule, example: t.ester.example(cap(prefixName({ locant: 1, atoms: [], node: name.ester!.node }, lang, style))), atoms: step.atoms };
      case "assemble": {
        const full = nameText(renderName(name, lang, style));
        const other = nameText(renderName(name, lang, style === "current" ? "older" : "current"));
        return { ...base, title: t.assemble.title, rule: t.assemble.rule, example: t.assemble.example(full, other === full ? null : other), atoms: g.atoms.map((_, i) => i) };
      }
    }
  });
}

/** How to get from a name to its structure (§4.5), shown when the user typed a name. */
export function fromNameSteps(s: Subject, lang: Lang, style: NameStyle): ExplainStep[] {
  const { g, name, analysis } = s;
  if (!name) return [];
  const t = EXPLAIN[lang].fromName;
  const names = EXPLAIN[lang].name;
  const n = name.atoms.length;
  const cap = (text: string) => (lang === "de" ? text.replace(/[a-zäöü]/, (c) => c.toUpperCase()) : text);
  const segments = renderName(name, lang, style);
  const parent = segments.find((x) => x.role === "parent" && x.atoms.length)!.text;
  // "but-2-ene" → "but" and "-2-ene"; benzene and phenol are one word
  const stem = parentStem(name, lang);
  const at = name.aromatic || name.hetero ? -1 : parent.toLowerCase().indexOf(stem);
  const cut = at < 0 ? [parent] : [parent.slice(0, at + stem.length), parent.slice(at + stem.length)].filter(Boolean);
  const parts = [...segments.filter((x) => x.role === "substituent" || !x.atoms.length).map((x) => x.text), ...cut];
  const ends = bondEndings(name, lang);
  const bonds = name.aromatic
    ? name.assembly
      ? t.bonds.biphenyl
      : t.bonds.benzene
    : [
        name.double.length ? names.multiple.double(name.double.length, name.double.join(","), ends.double) : "",
        name.triple.length ? names.multiple.triple(name.triple.length, name.triple.join(","), ends.triple) : "",
      ]
        .filter(Boolean)
        .join(" ") || t.bonds.none;
  const groups = [
    ...name.prefixes.map((p) => names.groups.item(cap(prefixName(p, lang, style)), locantText(p.locant))),
    ...(name.suffix?.locants ?? []).map((l) => names.groups.item(names.principal.groups[name.suffix!.kind][0], locantText(l))),
  ];
  const p = t.parent;
  return [
    { id: "split", ...t.split, example: t.split.example(parts.join(" | ")), atoms: [] },
    { id: "parent", title: p.title, rule: p.rule, example: name.assembly ? p.assembly(n / 2) : name.poly ? p.rings(n) : name.hetero ? EXPLAIN[lang].name.hetero.example(cap(name.hetero[lang])) : name.aromatic ? p.benzene : name.kind === "ring" ? p.ring(n) : p.chain(n), atoms: name.atoms, locants: true },
    { id: "bonds", title: t.bonds.title, rule: t.bonds.rule, example: bonds, atoms: [...name.double, ...name.triple].flatMap((l) => [name.atoms[l - 1], name.atoms[l % n]]) },
    { id: "groups", title: t.groups.title, rule: t.groups.rule, example: t.groups.example(groups.join("; ")), atoms: [...name.prefixes.flatMap((x) => x.atoms), ...suffixAtoms(g, name)] },
    { id: "hydrogens", ...t.hydrogens, example: t.hydrogens.example(analysis.formula), atoms: g.atoms.map((_, i) => i) },
  ];
}

/** "-2-ene", "-1,3-diene", "-1,2-diol": the endings of this name, with their locants */
function bondEndings(name: NameNode, lang: Lang) {
  const w = WORDS[lang];
  const ending = (locants: number[], word: string) => {
    let multiplier = locants.length > 1 ? MULTIPLIERS[locants.length] : "";
    if (multiplier.endsWith("a") && /^[ao]/.test(word)) multiplier = multiplier.slice(0, -1);
    return `-${locants.join(",")}-${multiplier}${word}`;
  };
  const kind: SuffixKind = name.suffix?.kind ?? "ol";
  const count = name.suffix?.locants.length ?? 0;
  return { double: ending(name.double, w.ene), triple: ending(name.triple, w.yne), suffix: `-${count > 1 ? ending(name.suffix!.locants, w[kind]).split("-").at(-1) : w[kind]}` };
}

/** The atoms of the principal group: the carbon with the locant, and the atoms on it that belong to no side group. */
function suffixAtoms(g: Graph, name: NameNode): number[] {
  const taken = new Set([...name.atoms, ...name.prefixes.flatMap((p) => p.atoms), ...(name.ester?.atoms ?? [])]);
  const found = new Set<number>();
  for (const l of name.suffix?.locants ?? []) {
    found.add(atomAt(name, l));
    for (const x of neighbours(g, atomAt(name, l))) {
      if (taken.has(x.atom)) continue;
      found.add(x.atom);
      // –CHO and –COOH on a ring: the oxygen atoms of that carbon too
      for (const y of neighbours(g, x.atom)) if (!taken.has(y.atom) && g.atoms[y.atom].el !== "C") found.add(y.atom);
    }
  }
  return [...found];
}
