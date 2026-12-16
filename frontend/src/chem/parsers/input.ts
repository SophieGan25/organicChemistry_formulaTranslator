// Decides what the typed text is (§4.2): a molecular formula, a condensed formula, SMILES or a name.
// The user never picks the kind. Safe corrections are applied (spaces, capital letters with one reading);
// unsafe ones are only offered ("Did you mean …?").
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { plainCounts } from "../formulaText";
import { toSmiles } from "../graph";
import { withEZForms } from "../isomers/ez";
import { commonName } from "../names/common";
import { nearTexts, readName, type ParsedName } from "../names/parse";
import { canonicalSmiles } from "../rdkit";
import { parseCondensed } from "./condensed";
import { caseReadings, isMolecular, isOrganicFormula, unknownElement } from "./formula";

export type Kind = "molecular" | "condensed" | "smiles" | "name" | "common";
export type Change = "spaces" | "case";

export interface Reading {
  kind: Kind;
  /** the text as it was read, after the safe corrections */
  text: string;
  changes: Change[];
  /** canonical SMILES of every structure the text stands for. Empty for a molecular formula: the isomer list follows. */
  smiles: string[];
  /** the parts of a systematic name, for the explanation */
  parsed?: ParsedName;
}
/** One reading the user may pick. Without a kind, the text is read again as typed text. */
export interface Option {
  text: string;
  kind?: Kind;
}
export type InputResult =
  | { type: "read"; reading: Reading }
  | { type: "choose"; options: Option[] }
  /** a formula the app lists no structures for: no carbon, or an element outside the scope (§6) */
  | { type: "outOfScope"; text: string }
  | { type: "unreadable"; element: string | null };

const SMILES_CHARS = /^[A-Za-z0-9@+\-[\]()=#$:/\\.%]+$/;
const FORMULA_CHARS = /^[A-Za-z0-9()=#≡–-]+$/;
const MAX_FORMS = 16; // E/Z forms shown for one structure

/** Reads `text` as one kind, or null when it is not of that kind. */
export function readAs(rdkit: RDKitModule, text: string, kind: Kind, changes: Change[] = []): Reading | null {
  const reading = (smiles: (string | null)[], parsed?: ParsedName): Reading | null => {
    const found = [...new Set(smiles.filter((s) => s !== null))];
    return found.length ? { kind, text, changes, smiles: found, parsed } : null;
  };
  /** a structure typed without E or Z stands for each of its forms (§4.4) */
  const forms = (smiles: string | null) => (smiles ? withEZForms(rdkit, smiles, MAX_FORMS) : []);
  switch (kind) {
    case "molecular":
      return isOrganicFormula(text) ? { kind, text, changes, smiles: [] } : null;
    case "common":
      return reading((commonName(text) ?? []).map((s) => canonicalSmiles(rdkit, s)));
    case "name": {
      const name = readName(rdkit, text);
      return name && reading(name.smiles, name.parsed);
    }
    case "condensed": {
      if (!FORMULA_CHARS.test(text)) return null;
      // C6H4 does not say where its two groups sit: each position is a reading
      const positions = text.includes("C6H4") ? ([2, 3, 4] as const) : ([4] as const);
      return reading(positions.flatMap((p) => parseCondensed(text, p)).flatMap((g) => forms(canonicalSmiles(rdkit, toSmiles(g)))));
    }
    case "smiles": {
      if (!SMILES_CHARS.test(text)) return null;
      const smiles = canonicalSmiles(rdkit, text);
      return reading(/[/\\]/.test(text) ? [smiles] : forms(smiles));
    }
  }
}

export function readInput(rdkit: RDKitModule, raw: string, kind?: Kind): InputResult {
  // C₅H₁₀ copied from a book or a web page: the counts are Unicode subscripts
  const text = plainCounts(raw.trim());
  const unreadable: InputResult = { type: "unreadable", element: null };
  if (!text) return unreadable;
  if (kind) {
    const reading = readAs(rdkit, text, kind);
    if (reading) return { type: "read", reading };
    return kind === "molecular" && isMolecular(text) ? { type: "outOfScope", text } : unreadable;
  }

  const attempt = (t: string, changes: Change[]): InputResult | null => {
    const molecular = isMolecular(t);
    const smiles = readAs(rdkit, t, "smiles", changes);
    // "CO" is carbon monoxide as a formula and methanol as SMILES: the user decides
    if (molecular && smiles) return { type: "choose", options: [{ text: t, kind: "molecular" }, { text: t, kind: "smiles" }] };
    // H2O, NaCl: a formula, but not one the app lists structures for
    if (molecular && !isOrganicFormula(t)) return { type: "outOfScope", text: t };
    for (const k of ["molecular", "common", "name", "condensed"] as const) {
      const reading = readAs(rdkit, t, k, changes);
      if (reading) return { type: "read", reading };
    }
    return smiles ? { type: "read", reading: smiles } : null;
  };
  const readable = (t: string) => !!commonName(t) || !!readName(rdkit, t);
  /** names one typing mistake away, each structure once */
  const near = (): InputResult | null => {
    if (!/^[a-zäöüß0-9,()\s-]+$/i.test(text) || text.replace(/[^a-zäöüß]/gi, "").length < 4) return null;
    const seen = new Set<string>();
    const options = nearTexts(text, readable).filter((t) => {
      const key = (commonName(t) ?? readName(rdkit, t)?.smiles ?? []).join(" ");
      return !seen.has(key) && !!seen.add(key);
    });
    return options.length ? { type: "choose", options: options.map((t) => ({ text: t })) } : null;
  };

  const direct = attempt(text, []);
  if (direct) return direct;
  const tight = text.replace(/\s+/g, "");
  const changes: Change[] = tight === text ? [] : ["spaces"];
  if (changes.length) {
    const joined = attempt(tight, changes);
    if (joined) return joined;
  }
  // text with a digit, or very short text, is a formula rather than a name: capital letters first, then typing mistakes
  const formulaLike = /\d/.test(tight) || tight.length <= 3;
  if (!formulaLike) {
    const names = near();
    if (names) return names;
  }
  if (FORMULA_CHARS.test(tight)) {
    // nobelium, copernicium and nihonium are in no formula a class writes: c8h9no2 is C8H9NO2
    let cased = caseReadings(tight).filter((t) => t !== tight && !(tight.length > 2 && /No|Cn|Nh/.test(t)));
    // a word that only happens to be made of element symbols is no formula
    if (!formulaLike) cased = cased.filter((t) => attempt(t, [])?.type === "read");
    if (cased.length === 1) {
      const fixed = attempt(cased[0], [...changes, "case"]);
      if (fixed) return fixed;
    }
    // co2 = CO2 or Co2: lower case hides two readings, so nothing is changed without the user (§4.2)
    if (cased.length > 1) return { type: "choose", options: cased.map((t) => ({ text: t })) };
  }
  return (formulaLike && near()) || { type: "unreadable", element: unknownElement(tight) };
}
