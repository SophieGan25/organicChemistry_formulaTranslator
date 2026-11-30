// Renders a structured name as text, per language (§4.8). Names are rendered, never translated.
// Each segment keeps its role and atoms, so the name can be coloured like the structure (§4.7).
import type { NameNode, Prefix } from "../naming/namer";
import { COMPLEX_MULTIPLIERS, MULTIPLIERS, SIMPLE_PREFIX, STEMS, WORDS, type Lang } from "./tables";

/** "current": but-2-ene (IUPAC since 1993). "older": 2-butene. Both are accepted as input. */
export type NameStyle = "current" | "older";

export interface Segment {
  text: string;
  role: "substituent" | "parent";
  atoms: number[];
}

export function renderName(name: NameNode, lang: Lang, style: NameStyle = "current"): Segment[] {
  const parts = nodeParts(name, lang, style);
  const segments: Segment[] = parts.prefixes.map((p) => ({ text: p.text, role: "substituent", atoms: p.atoms }));
  segments.push({ text: parts.parent, role: "parent", atoms: name.atoms });
  if (name.stereo.length) {
    const labels = name.stereo.length === 1 ? name.stereo[0].ez : name.stereo.map((s) => `${s.locant}${s.ez}`).join(",");
    segments.unshift({ text: `(${labels})-`, role: "parent", atoms: [] });
  }
  // German substance names are nouns: the first letter of the name is a capital (E and Z already are)
  if (lang === "de") {
    const first = segments.find((s) => /[a-z]/.test(s.text))!;
    first.text = first.text.replace(/[a-z]/, (c) => c.toUpperCase());
  }
  return segments;
}

export const nameText = (segments: Segment[]) => segments.map((s) => s.text).join("");

/**
 * Sort key for alphabetical order: the letters of the English prefix name. The full name follows,
 * so names with the same letters are ordered by their locants: (1-methylpropyl) before (2-methylpropyl).
 */
export function citationKey(prefix: Prefix): string {
  const name = prefixName(prefix, "en", "current");
  return `${name.replace(/[^a-z]/g, "")} ${name}`;
}

/** The name of a side group without its locant: "methyl", "(1-methylethyl)" */
export function prefixName(prefix: Prefix, lang: Lang, style: NameStyle): string {
  if (prefix.simple) return SIMPLE_PREFIX[prefix.simple][lang];
  const parts = nodeParts(prefix.node!, lang, style);
  return parts.prefixes.map((p) => p.text).join("") + parts.parent;
}

interface Suffix {
  locants: number[];
  shown: boolean;
  word: string;
}

function nodeParts(node: NameNode, lang: Lang, style: NameStyle): { prefixes: { text: string; atoms: number[] }[]; parent: string } {
  const w = WORDS[lang];
  const show = shownLocants(node);

  // side groups: identical ones are collected with a multiplier
  const groups: { name: string; complex: boolean; locants: number[]; atoms: number[] }[] = [];
  for (const p of node.prefixes) {
    const name = prefixName(p, lang, style);
    const last = groups[groups.length - 1];
    if (last?.name === name) {
      last.locants.push(p.locant);
      last.atoms.push(...p.atoms);
    } else {
      // a group name with its own prefixes or locants goes in parentheses and takes bis, tris …
      const complex = !!p.node && (p.node.prefixes.length > 0 || /\d/.test(name));
      groups.push({ name, complex, locants: [p.locant], atoms: [...p.atoms] });
    }
  }
  const prefixes = groups.map((gr, i) => {
    const multiplier = (gr.complex ? COMPLEX_MULTIPLIERS : MULTIPLIERS)[gr.locants.length];
    const locants = show.prefix ? `${i ? "-" : ""}${gr.locants.join(",")}-` : "";
    return { text: locants + multiplier + (gr.complex ? `(${gr.name})` : gr.name), atoms: gr.atoms };
  });

  // parent: stem, then the endings in order
  const suffixes: Suffix[] = [];
  let text: string;
  let stem = true; // the text so far is a bare stem, which takes an "a" before di-, tri- …
  if (node.aromatic) {
    stem = false;
    if (node.group) text = w.phenyl;
    else if (node.ol.length === 1) text = w.phenol;
    else {
      text = w.benzene;
      if (node.ol.length) suffixes.push({ locants: node.ol, shown: show.ol, word: w.ol });
    }
  } else {
    text = (node.kind === "ring" ? w.cyclo : "") + STEMS[node.atoms.length];
    if (node.double.length) suffixes.push({ locants: node.double, shown: show.unsaturation, word: w.ene });
    if (node.triple.length) suffixes.push({ locants: node.triple, shown: show.unsaturation, word: w.yne });
    if (!suffixes.length && !node.group) suffixes.push({ locants: [], shown: false, word: w.ane });
    if (node.ol.length) suffixes.push({ locants: node.ol, shown: show.ol, word: w.ol });
    if (node.group) suffixes.push({ locants: [], shown: false, word: w.yl });
  }
  let front = ""; // older style: the first locants move in front of the stem (2-butene)
  for (const s of suffixes) {
    let multiplier = s.locants.length > 1 ? MULTIPLIERS[s.locants.length] : "";
    if (multiplier.endsWith("a") && /^[ao]/.test(s.word)) multiplier = multiplier.slice(0, -1); // tetrol
    const word = multiplier + s.word;
    if (stem && multiplier) text += "a"; // buta-1,3-diene
    else if (text.endsWith("e") && /^[aeiouy]/.test(word)) text = text.slice(0, -1); // propan-2-ol, but-1-en-3-yne
    if (s.shown) {
      if (style === "older" && !front) front = `${s.locants.join(",")}-`;
      else text += `-${s.locants.join(",")}-`;
    }
    text += word;
    stem = false;
  }
  if (front && prefixes.length) front = `-${front}`;
  return { prefixes, parent: front + text };
}

/** Locants are left out where only one position is possible (P-31.1.4.2.4). */
function shownLocants(node: NameNode): { prefix: boolean; unsaturation: boolean; ol: boolean } {
  const n = node.atoms.length;
  const none = { prefix: false, unsaturation: false, ol: false };
  if (n === 1) return none; // chloromethane, methanol
  // every position carries the same group: hexachloroethane, tetrachloroethene, hexachlorobenzene
  const kinds = new Set(node.prefixes.map((p) => p.simple));
  const saturated = !node.double.length && !node.triple.length;
  if (!node.group && node.full && !node.ol.length && kinds.size === 1 && !kinds.has(undefined) && (saturated || n === 2))
    return none;
  if (node.kind === "chain" && n === 2) {
    // ethene and ethyne need no locant; one group on two equal carbons needs none either (chloroethane, ethanol)
    const single = !node.group && node.prefixes.length + node.ol.length === 1;
    return { prefix: !single, unsaturation: false, ol: !single };
  }
  if (node.kind === "ring" && !node.group) {
    // one group, one -OH or one double bond on a ring: every position is the same (chlorobenzene, cyclohexene)
    if (node.prefixes.length + node.ol.length + node.double.length + node.triple.length === 1) return none;
    if (node.aromatic && node.ol.length === 1) return { prefix: true, unsaturation: false, ol: false }; // 2-methylphenol
  }
  return { prefix: true, unsaturation: true, ol: true };
}
