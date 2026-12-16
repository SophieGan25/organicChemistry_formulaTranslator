// Renders a structured name as text, per language (§4.8). Names are rendered, never translated.
// Each segment keeps its role and atoms, so the name can be coloured like the structure (§4.7).
import type { NameNode, Prefix, SuffixKind } from "../naming/namer";
import { COMPLEX_MULTIPLIERS, MULTIPLIERS, SIMPLE_PREFIX, STEMS, WORDS, type Lang } from "./tables";

/** "current": but-2-ene (IUPAC since 1993). "older": 2-butene. Both are accepted as input. */
export type NameStyle = "current" | "older";

export interface Segment {
  text: string;
  role: "substituent" | "parent";
  atoms: number[];
}

/** The stem of a parent with what stands in front of it: "but", "cyclohex", "bicyclo[2.2.1]hept", "spiro[4.5]dec" */
export function parentStem(node: NameNode, lang: Lang): string {
  const w = WORDS[lang];
  if (node.assembly) return node.aromatic ? `1,1′-bi${w.phenyl}` : `1,1′-bi(${w.cyclo}${STEMS[node.atoms.length / 2]}${w.ane})`;
  if (node.hetero) return node.hetero[lang];
  if (node.aromatic) return node.poly ? w.naphthalene : w.benzene;
  const front = node.poly ? `${w[node.poly.kind]}[${node.poly.sizes.join(".")}]` : node.kind === "ring" ? w.cyclo : "";
  return front + STEMS[node.atoms.length];
}

/** A locant as it is written: 0 stands for the nitrogen of an amine (N-methyl), 4.5 for 4′ in a ring assembly */
export const locantText = (locant: number) => (locant === 0 ? "N" : Number.isInteger(locant) ? String(locant) : `${Math.floor(locant)}′`);

/** The atom of the parent with this locant; 4′ (4.5) is atom 4 of the second ring of an assembly */
export const atomAt = (node: NameNode, locant: number) => node.atoms[Number.isInteger(locant) ? locant - 1 : node.atoms.length / 2 + Math.floor(locant) - 1];

/** Each atom of the parent with its locant as it is written, for numbered drawings: naphthalene's 4a and 8a get none */
export const atomLocants = (node: NameNode): [atom: number, locant: string][] =>
  (node.poly?.kind === "naphthalene" ? node.atoms.slice(0, 8) : node.atoms).map((a, i) => [
    a,
    // an ASCII apostrophe: RDKit's atom labels drop the prime sign ′
    node.assembly && i >= node.atoms.length / 2 ? `${i - node.atoms.length / 2 + 1}'` : String(i + 1),
  ]);

export function renderName(name: NameNode, lang: Lang, style: NameStyle = "current"): Segment[] {
  const parts = nodeParts(name, lang, style);
  const segments: Segment[] = parts.prefixes.map((p) => ({ text: p.text, role: "substituent", atoms: p.atoms }));
  segments.push({ text: parts.parent, role: "parent", atoms: name.atoms });
  if (name.stereo.length) segments.unshift({ text: `${stereoText(name)}-`, role: "parent", atoms: [] });
  if (name.ester) {
    // an ester has two words in English (ethyl ethanoate) and one in German (Ethylethanoat, Methyl-2-chlorpropanoat)
    const alkyl = prefixName({ locant: 1, atoms: [], node: name.ester.node }, lang, style);
    const complex = name.ester.node.prefixes.length > 0 || /\d/.test(alkyl);
    const joint = lang === "en" ? " " : /^[a-z]/.test(segments[0].text) ? "" : "-";
    segments.unshift({ text: (lang === "de" && complex ? `(${alkyl})` : alkyl) + joint, role: "substituent", atoms: name.ester.atoms });
  }
  // German substance names are nouns: the first letter of the name is a capital (E, Z and N already are)
  if (lang === "de") {
    const first = segments.find((s) => /[a-zäöü]/.test(s.text))!;
    first.text = first.text.replace(/[a-zäöü]/, (c) => c.toUpperCase());
  }
  return segments;
}

export const nameText = (segments: Segment[]) => segments.map((s) => s.text).join("");

/** (E), or (2E,4Z) when there are several double bonds with two forms */
const stereoText = (node: NameNode) => `(${node.stereo.length === 1 && !node.group ? node.stereo[0].ez : node.stereo.map((s) => `${s.locant}${s.ez}`).join(",")})`;

/**
 * Sort key for alphabetical order: the letters of the English prefix name. The full name follows,
 * so names with the same letters are ordered by their locants: (1-methylpropyl) before (2-methylpropyl).
 */
export function citationKey(prefix: Prefix): string {
  const name = prefixName(prefix, "en", "current");
  return `${name.replace(/[^a-z]/g, "")} ${name}`;
}

/** The name of a side group without its locant: "methyl", "(1-methylethyl)" without the parentheses, "methoxy", "methylidene" */
export function prefixName(prefix: Prefix, lang: Lang, style: NameStyle): string {
  if (prefix.simple) return SIMPLE_PREFIX[prefix.simple][lang];
  if (prefix.amino) return citedGroups(prefix.amino, lang, style, false).map((p) => p.text).join("") + SIMPLE_PREFIX.amino[lang]; // methylamino
  const node = prefix.node!;
  const w = WORDS[lang];
  const parts = nodeParts(node, lang, style);
  const own = parts.prefixes.map((p) => p.text).join("");
  let name = own + parts.parent;
  if (prefix.link === "ylidene") name = name.slice(0, -w.yl.length) + w.ylidene;
  if (prefix.link === "oxy") {
    // methoxy, ethoxy, propoxy, butoxy and phenoxy are shortened; longer groups keep their -yl: pentyloxy
    const short = node.kind === "chain" && node.atoms.length <= 4 && !node.double.length && !node.triple.length;
    name = short ? own + STEMS[node.atoms.length] + w.oxy : node.aromatic ? own + w.phenoxy : name + w.oxy;
  }
  // a side group with a form of its own carries its E or Z: (1E)-prop-1-enyl
  return node.stereo.length ? `${stereoText(node)}-${name}` : name;
}

/** The side groups of a parent (or of a nitrogen) as they are written: identical ones are collected with a multiplier. */
function citedGroups(cited: Prefix[], lang: Lang, style: NameStyle, showLocants: boolean): { text: string; atoms: number[] }[] {
  const groups: { name: string; complex: boolean; carbon: boolean; locants: number[]; atoms: number[] }[] = [];
  for (const p of cited) {
    const name = prefixName(p, lang, style);
    const last = groups[groups.length - 1];
    if (last?.name === name) {
      last.locants.push(p.locant);
      last.atoms.push(...p.atoms);
    } else {
      // a group name with its own prefixes or locants goes in parentheses and takes bis, tris …
      const complex = !!p.amino || (!!p.node && (p.node.prefixes.length > 0 || /\d/.test(name)));
      groups.push({ name, complex, carbon: !!p.node, locants: [p.locant], atoms: [...p.atoms] });
    }
  }
  return groups.map((gr, i) => {
    const multiplier = (gr.complex ? COMPLEX_MULTIPLIERS : MULTIPLIERS)[gr.locants.length];
    // a group on the nitrogen of an amine or amide always says so: N-methyl
    const locants = showLocants || gr.locants.includes(0) ? `${i ? "-" : ""}${gr.locants.map(locantText).join(",")}-` : "";
    // a name that has parentheses inside takes square brackets: [(1E)-prop-1-enyl]
    // Without a locant in between, a carbon group would run into the group before it:
    // cyclopropyl(methoxy)methanol is not (cyclopropylmethoxy)methanol
    const runsOn = i > 0 && !locants && gr.carbon && gr.locants.length === 1;
    const wrapped = !gr.complex && !runsOn ? gr.name : gr.name.includes("(") ? `[${gr.name}]` : `(${gr.name})`;
    return { text: locants + multiplier + wrapped, atoms: gr.atoms };
  });
}

/** endings that sit at the end of a chain and take no locant */
export const AT_END: readonly SuffixKind[] = ["al", "oic", "oate", "amide", "nitrile"];

interface Ending {
  locants: number[];
  shown: boolean;
  word: string;
}

function nodeParts(node: NameNode, lang: Lang, style: NameStyle): { prefixes: { text: string; atoms: number[] }[]; parent: string } {
  const w = WORDS[lang];
  const show = shownLocants(node);

  const prefixes = citedGroups(node.prefixes, lang, style, show.prefix);

  // parent: stem, then the endings in order
  const endings: Ending[] = [];
  const suffix = node.suffix;
  // on a chain, the groups with a carbon of their own sit at the ends: they take no locant
  const atEnd = (kind: SuffixKind) => AT_END.includes(kind);
  let text: string;
  let stem = true; // the text so far is a bare stem, which takes an "a" before di-, tri- …
  if (node.assembly) {
    // a ring assembly with an ending is set in square brackets: [1,1′-biphenyl]-4-ol
    stem = false;
    text = suffix ? `[${parentStem(node, lang)}]` : parentStem(node, lang);
    if (suffix) endings.push({ locants: suffix.locants, shown: true, word: w[suffix.kind] });
  } else if (node.hetero) {
    // oxolane, pyridine: the ring has a name of its own
    stem = false;
    text = node.hetero[lang];
    if (suffix) endings.push({ locants: suffix.locants, shown: true, word: w[suffix.kind] });
  } else if (node.aromatic) {
    stem = false;
    if (node.poly) {
      text = w.naphthalene;
      if (suffix) endings.push({ locants: suffix.locants, shown: true, word: w[suffix.kind] });
    } else if (node.group) text = w.phenyl;
    else if (suffix?.locants.length === 1 && suffix.kind in w.retained) text = w.retained[suffix.kind as keyof typeof w.retained];
    else {
      text = w.benzene;
      if (suffix) endings.push({ locants: suffix.locants, shown: show.suffix, word: w[suffix.kind] });
    }
  } else {
    text = parentStem(node, lang);
    if (node.double.length) endings.push({ locants: node.double, shown: show.unsaturation, word: w.ene });
    if (node.triple.length) endings.push({ locants: node.triple, shown: show.unsaturation, word: w.yne });
    if (!endings.length && !node.group) endings.push({ locants: [], shown: false, word: w.ane });
    if (suffix) endings.push({ locants: suffix.locants, shown: show.suffix && !atEnd(suffix.kind), word: w[suffix.kind] });
    if (node.group) endings.push({ locants: [], shown: false, word: w.yl });
  }
  let front = ""; // older style: the first locants move in front of the stem (2-butene)
  for (const s of endings) {
    let multiplier = s.locants.length > 1 ? MULTIPLIERS[s.locants.length] : "";
    if (multiplier.endsWith("a") && /^[ao]/.test(s.word)) multiplier = multiplier.slice(0, -1); // tetrol
    const word = multiplier + s.word;
    if (stem && multiplier) text += "a"; // buta-1,3-diene
    else if (text.endsWith("e") && /^[aeiouy]/.test(word)) text = text.slice(0, -1); // propan-2-ol, but-1-en-3-yne
    if (s.shown) {
      // a name that starts with bicyclo[…] keeps its locants where they are
      if (style === "older" && !front && !node.poly && !node.hetero && !node.assembly) front = `${s.locants.join(",")}-`;
      else text += `-${s.locants.map(locantText).join(",")}-`;
    }
    text += word;
    stem = false;
  }
  // a parent that starts with a number is set off from the side groups: 2-methyl-2-butene, 2-methyl-1,4-dioxane
  const parent = front + text;
  return { prefixes, parent: prefixes.length && /^\d/.test(parent) ? `-${parent}` : parent };
}

/** Locants are left out where only one position is possible (P-31.1.4.2.4). */
function shownLocants(node: NameNode): { prefix: boolean; unsaturation: boolean; suffix: boolean } {
  const n = node.atoms.length;
  const none = { prefix: false, unsaturation: false, suffix: false };
  if (n === 1) return none; // chloromethane, methanol
  if (node.poly || node.hetero || node.assembly) return { prefix: true, unsaturation: true, suffix: true }; // the positions of these rings differ
  const suffix = node.suffix?.locants.length ?? 0;
  const onCarbon = node.prefixes.filter((p) => p.locant > 0).length;
  // every position carries the same group: hexachloroethane, tetrachloroethene, hexachlorobenzene
  const kinds = new Set(node.prefixes.map((p) => p.simple));
  const saturated = !node.double.length && !node.triple.length;
  if (!node.group && node.full && !suffix && kinds.size === 1 && !kinds.has(undefined) && !kinds.has("oxo") && (saturated || n === 2)) return none;
  if (node.kind === "chain" && n === 2) {
    // ethene and ethyne need no locant; one group on two equal carbons needs none either (chloroethane, ethanol)
    const single = !node.group && onCarbon + suffix === 1;
    return { prefix: !single, unsaturation: false, suffix: !single };
  }
  if (node.kind === "ring" && !node.group) {
    // one group, one principal group or one double bond on a ring: every position is the same (chlorobenzene, cyclohexene)
    if (onCarbon + suffix + node.double.length + node.triple.length === 1) return none;
    if (node.aromatic && suffix === 1) return { prefix: true, unsaturation: false, suffix: false }; // 2-methylphenol
  }
  return { prefix: true, unsaturation: true, suffix: true };
}
