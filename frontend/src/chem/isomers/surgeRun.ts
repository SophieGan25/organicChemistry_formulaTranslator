// Runs the Surge WebAssembly build once and streams its SMILES lines.
// Works in a Web Worker (the app) and in Node (tests). Each run uses a fresh module instance.
import createSurge from "./surge.mjs";

export interface SurgeResult {
  lines: string[];
  /** true = Surge finished on its own; false = stopped at maxLines or the deadline */
  complete: boolean;
}

class StopSurge extends Error {}

// Formulas Surge may receive: element symbols with counts only, from the elements in scope (§6).
const FORMULA = /^(?:(?:C|H|N|O|F|Cl|Br|I)\d*)+$/;

export function isSurgeFormula(formula: string): boolean {
  return FORMULA.test(formula) && formula.includes("C");
}

export async function runSurge(
  formula: string,
  maxDegree: 2 | 3 | 4,
  maxLines: number,
  deadline: number,
  onLine?: (smiles: string) => void,
): Promise<SurgeResult> {
  if (!isSurgeFormula(formula)) throw new Error(`not a formula Surge can take: ${formula}`);
  const lines: string[] = [];
  let stopped = false;
  const mod = await createSurge({
    print: (line: string) => {
      if (stopped) return;
      lines.push(line);
      onLine?.(line);
      if (lines.length >= maxLines || Date.now() > deadline) {
        stopped = true;
        throw new StopSurge(); // unwinds out of the WebAssembly call
      }
    },
    printErr: () => {}, // Surge writes its statistics to stderr
  });
  try {
    mod.callMain(["-S", "-R", `-d${maxDegree}`, formula]);
  } catch (e) {
    if (!(e instanceof StopSurge) && !stopped) throw e;
  }
  return { lines, complete: !stopped };
}
