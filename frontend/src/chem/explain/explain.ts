// Builds the steps of the Explanation panel (§4.5) for one structure and one output format.
// The Name tab follows the decisions the namer recorded; the other tabs follow the drawing rules of their format.
import type { Analysis } from "../analysis/analyse";
import type { Piece } from "../condensed";
import { neighbours, type Graph } from "../graph";
import { nameText, prefixName, renderName, type NameStyle } from "../names/render";
import { COMPLEX_MULTIPLIERS, MULTIPLIERS, SIMPLE_PREFIX, STEMS, WORDS, type Lang } from "../names/tables";
import type { NameNode, Prefix, Step } from "../naming/namer";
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
  const sideLocants = name ? [...new Set(name.prefixes.map((p) => p.locant))].sort((x, y) => x - y).join(",") : "";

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
      const backbone = !name ? b.plain(a.carbons) : name.kind === "ring" ? b.ring(name.atoms.length, sideLocants) : b.chain(name.atoms.length, sideLocants);
      return [
        { id: "counts", ...t.displayed.counts, example: t.displayed.counts.example(a.formula, counts), atoms: [] },
        { id: "backbone", title: b.title, rule: b.rule, example: backbone, atoms: carbons },
        { id: "others", ...t.displayed.others, example: t.displayed.others.example(bondsOf(2), bondsOf(3), others), atoms: [...new Set([...multiple, ...hetero])] },
        { id: "hydrogens", ...t.displayed.hydrogens, example: t.displayed.hydrogens.example(counts, a.formula), atoms: all, question: ask(t.displayed.hydrogens.ask, 4, [2, 3, 5]) },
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
  const endings = EXPLAIN[lang].endings;
  const w = WORDS[lang];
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
          example: t.principal.example(step.locants.length, ends.ol, step.locants.join(",")),
          atoms: hydroxyAtoms(g, name),
          question: ask(t.principal.ask, endings[3], [endings[4], endings[5], endings[0]]),
        };
      case "parent": {
        const sizes = [n - 1, n + 1, analysis.carbons, n + 2].filter((x) => x > 0);
        if (step.aromatic)
          return { ...base, title: t.benzene.title, rule: t.benzene.rule, example: t.benzene.example(name.ol.length === 1), atoms: step.atoms, question: ask(t.benzene.ask, 6, [5, 7, 8]) };
        if (step.kind === "ring")
          return { ...base, title: t.ring.title, rule: t.ring.rule, example: t.ring.example(n, STEMS[n]), atoms: step.atoms, question: ask(t.ring.ask, n, sizes) };
        return { ...base, title: t.chain.title, rule: t.chain.rule, example: t.chain.example(n, STEMS[n], step.choices > 1), atoms: step.atoms, question: ask(t.chain.ask, n, sizes) };
      }
      case "numbering": {
        const features = {
          ol: name.ol,
          multiple: sorted([...name.double, ...name.triple]),
          groups: sorted(name.prefixes.map((p) => p.locant)),
        };
        const present = (["ol", "multiple", "groups"] as const).filter((k) => features[k].length);
        const first = present[0];
        return {
          ...base,
          title: t.numbering.title(name.kind === "ring"),
          rule: t.numbering.rule,
          example: t.numbering.example(present.map((k) => `${t.numbering.labels[k]}: ${features[k].join(",")}`)),
          atoms: step.atoms,
          locants: true,
          question: ask(t.numbering.ask[first], features[first][0], [1, 2, 3, 4]),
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
          example: t.groups.example(step.items.map((p) => t.groups.item(groupName(p), p.locant))),
          atoms: step.items.flatMap((p) => p.atoms),
          question: ask(t.groups.ask(first.locant), groupName(first), pool),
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
            repeated.map(([k, group]) => t.multipliers.item(group.length, k, `${group.map((p) => p.locant).join(",")}-${prefix(k, group.length)}${k.toLowerCase()}`)),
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
  const w = WORDS[lang];
  const n = name.atoms.length;
  const cap = (text: string) => (lang === "de" ? text.replace(/[a-zäöü]/, (c) => c.toUpperCase()) : text);
  const segments = renderName(name, lang, style);
  const parent = segments.find((x) => x.role === "parent" && x.atoms.length)!.text;
  // "but-2-ene" → "but" and "-2-ene"; benzene and phenol are one word
  const stem = (name.kind === "ring" ? w.cyclo : "") + STEMS[n];
  const at = name.aromatic ? -1 : parent.toLowerCase().indexOf(stem);
  const cut = at < 0 ? [parent] : [parent.slice(0, at + stem.length), parent.slice(at + stem.length)].filter(Boolean);
  const parts = [...segments.filter((x) => x.role === "substituent" || !x.atoms.length).map((x) => x.text), ...cut];
  const ends = bondEndings(name, lang);
  const bonds = name.aromatic
    ? t.bonds.benzene
    : [
        name.double.length ? names.multiple.double(name.double.length, name.double.join(","), ends.double) : "",
        name.triple.length ? names.multiple.triple(name.triple.length, name.triple.join(","), ends.triple) : "",
      ]
        .filter(Boolean)
        .join(" ") || t.bonds.none;
  const groups = [...name.prefixes.map((p) => names.groups.item(cap(prefixName(p, lang, style)), p.locant)), ...name.ol.map((l) => t.groups.ol(l))];
  const p = t.parent;
  return [
    { id: "split", ...t.split, example: t.split.example(parts.join(" | ")), atoms: [] },
    { id: "parent", title: p.title, rule: p.rule, example: name.aromatic ? p.benzene : name.kind === "ring" ? p.ring(n) : p.chain(n), atoms: name.atoms, locants: true },
    { id: "bonds", title: t.bonds.title, rule: t.bonds.rule, example: bonds, atoms: [...name.double, ...name.triple].flatMap((l) => [name.atoms[l - 1], name.atoms[l % n]]) },
    { id: "groups", title: t.groups.title, rule: t.groups.rule, example: t.groups.example(groups.join("; ")), atoms: [...name.prefixes.flatMap((x) => x.atoms), ...hydroxyAtoms(g, name)] },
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
  return { double: ending(name.double, w.ene), triple: ending(name.triple, w.yne), ol: `-${name.ol.length > 1 ? ending(name.ol, w.ol).split("-").at(-1) : w.ol}` };
}

/** the oxygen atoms of the –OH groups named by -ol */
function hydroxyAtoms(g: Graph, name: NameNode): number[] {
  const found = name.ol.flatMap((l) =>
    neighbours(g, name.atoms[l - 1])
      .filter((x) => g.atoms[x.atom].el === "O" && g.atoms[x.atom].h === 1)
      .map((x) => x.atom),
  );
  return [...new Set(found)];
}
