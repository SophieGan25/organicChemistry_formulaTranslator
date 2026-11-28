// Every possible structure for a molecular formula, up to MAX_ISOMERS (§4.4, §7.2).
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { canonicalSmiles } from "../rdkit";
import { withEZForms } from "./ez";
import { runSurge } from "./surgeRun";

export const MAX_ISOMERS = 50;
export const ISOMER_TIMEOUT_MS = 2000;

export interface IsomerResult {
  /** canonical isomeric SMILES; E and Z forms sit next to each other */
  isomers: string[];
  /** false = stopped early, so the app says "at least 50" */
  complete: boolean;
}

/**
 * Runs Surge twice: -d2 (unbranched chains and rings) and then -d4 (everything). Surge writes the
 * most branched isomers first, so without the -d2 stage the straight chain is cut off for large
 * formulas. A -d3 stage was measured and dropped: for C30H62 it needs 7 s for 50 lines, -d4 needs 1.5 s.
 */
export async function generateIsomers(
  rdkit: RDKitModule,
  formula: string,
  max = MAX_ISOMERS,
  deadline = Date.now() + ISOMER_TIMEOUT_MS,
  onIsomer?: (smiles: string) => void,
): Promise<IsomerResult> {
  const seen = new Set<string>(); // constitutions already taken
  const isomers: string[] = [];
  let complete = false;
  for (const degree of [2, 4] as const) {
    // each line is handled as it arrives, so the page already has it if the worker is ended later
    const run = await runSurge(formula, degree, Number.MAX_SAFE_INTEGER, deadline, (line) => {
      const c = canonicalSmiles(rdkit, line);
      if (c && !seen.has(c)) {
        seen.add(c);
        for (const form of withEZForms(rdkit, c, max - isomers.length)) {
          isomers.push(form);
          onIsomer?.(form);
        }
      }
      return isomers.length >= max; // true stops Surge
    });
    // shortcut: a formula with exactly `max` structures is reported as "at least", fine for a display cap
    if (isomers.length >= max || !run.complete) return { isomers, complete: false };
    complete = true;
  }
  return { isomers, complete };
}
