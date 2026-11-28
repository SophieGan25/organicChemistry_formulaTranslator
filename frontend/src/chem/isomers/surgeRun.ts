// Runs the Surge WebAssembly build once and streams its SMILES lines.
// Works in a Web Worker (the app) and in Node (tests). Each run uses a fresh module instance.
import createSurge from "./surge.mjs";

export interface SurgeResult {
  lines: string[];
  /** true = Surge finished on its own; false = stopped at maxLines or the deadline */
  complete: boolean;
}

class StopSurge extends Error {}

/** Error messages of runSurge that the UI turns into text for the user */
export const FORMULA_IMPOSSIBLE = "formula-impossible"; // no molecule can have this formula (wrong number of hydrogens)
export const FORMULA_TOO_LARGE = "formula-too-large";

// Formulas Surge may receive: element symbols with counts only, from the elements in scope (§6).
const FORMULA = /^(?:(?:Cl|Br|C|H|N|O|F|I)\d*)+$/;
// Surge handles up to 64 atoms other than hydrogen, and its WebAssembly build crashes at exactly 64.
const MAX_HEAVY_ATOMS = 63;

/** Atom count per element, or null when the text is not a formula of the elements in scope. */
export function formulaCounts(formula: string): Map<string, number> | null {
  if (!FORMULA.test(formula)) return null;
  const counts = new Map<string, number>();
  for (const [, el, n] of formula.matchAll(/(Cl|Br|C|H|N|O|F|I)(\d*)/g)) counts.set(el, (counts.get(el) ?? 0) + (n === "" ? 1 : Number(n)));
  return counts;
}

/** A formula with at least one carbon, which is what the isomer list is for. */
export function isSurgeFormula(formula: string): boolean {
  return (formulaCounts(formula)?.get("C") ?? 0) > 0;
}

export async function runSurge(
  formula: string,
  maxDegree: 2 | 3 | 4,
  maxLines: number,
  deadline: number,
  /** called for every line as it arrives; return true to stop Surge */
  onLine?: (smiles: string) => boolean | void,
): Promise<SurgeResult> {
  if (!isSurgeFormula(formula)) throw new Error(`not a formula Surge can take: ${formula}`);
  const heavy = [...formulaCounts(formula)!].reduce((sum, [el, n]) => sum + (el === "H" ? 0 : n), 0);
  if (heavy > MAX_HEAVY_ATOMS) throw new Error(FORMULA_TOO_LARGE);
  const lines: string[] = [];
  const errors: string[] = [];
  let stopped = false;
  const mod = await createSurge({
    print: (line: string) => {
      if (stopped) return;
      lines.push(line);
      const enough = onLine?.(line) === true;
      if (enough || lines.length >= maxLines || Date.now() > deadline) {
        stopped = true;
        throw new StopSurge(); // unwinds out of the WebAssembly call
      }
    },
    // Surge writes its statistics to stderr, and its errors as ">E surge : …"
    printErr: (line: string) => {
      if (line.startsWith(">E")) errors.push(line);
    },
  });
  try {
    mod.callMain(["-S", "-R", `-d${maxDegree}`, formula]);
  } catch (e) {
    if (!(e instanceof StopSurge) && !stopped) throw e;
  }
  // after a deliberate stop Surge reports "output error", which is not a failure
  if (errors.length && !stopped) {
    if (errors[0].includes("impossible parity")) throw new Error(FORMULA_IMPOSSIBLE);
    if (errors[0].includes("too many")) throw new Error(FORMULA_TOO_LARGE);
    throw new Error(errors[0]);
  }
  return { lines, complete: !stopped };
}
