// The counts of a formula as subscripts, in text that is typed, shown and exported.

export const SUB = "₀₁₂₃₄₅₆₇₈₉";

/** CH3–CH2–OH → CH₃–CH₂–OH. For a text that is a formula and nothing else. */
export const subscript = (formula: string) => formula.replace(/(?<=[A-Za-z)₀-₉])\d+/g, (digits) => [...digits].map((d) => SUB[Number(d)]).join(""));

/** CH₃OH → CH3OH: the form the parsers read */
export const plainCounts = (text: string) => text.replace(/[₀-₉]/g, (d) => String(SUB.indexOf(d)));

const FORMULA = /(?<![\p{L}\p{N}])(?:[A-Z][a-z]?|[()=≡–]|(?<=[A-Za-z)\d])\d)+(?![\p{L}\p{N}′])/gu;
const SERIES = /CnH2n(?:[+−-]\d)?/g;

/**
 * Cuts running text into plain parts and counts. A word counts as a formula when it holds two different elements:
 * CH3 and NO2 do, but C2 and C2=C3 name positions in a chain.
 */
export function formulaParts(text: string): { text: string; sub: boolean }[] {
  const subs: [number, number][] = [];
  for (const m of text.matchAll(SERIES)) subs.push([m.index + 1, m.index + 2], [m.index + 3, m.index + m[0].length]);
  for (const m of text.matchAll(FORMULA))
    if (new Set(m[0].match(/[A-Z][a-z]?/g)).size > 1) for (const d of m[0].matchAll(/\d+/g)) subs.push([m.index + d.index, m.index + d.index + d[0].length]);
  const out: { text: string; sub: boolean }[] = [];
  let at = 0;
  for (const [from, to] of subs.sort((a, b) => a[0] - b[0])) {
    if (from > at) out.push({ text: text.slice(at, from), sub: false });
    out.push({ text: text.slice(from, to), sub: true });
    at = to;
  }
  if (at < text.length) out.push({ text: text.slice(at), sub: false });
  return out;
}
