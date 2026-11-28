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
    // a later stage repeats the earlier ones, so `max` lines are always enough for the missing ones
    const run = await runSurge(formula, degree, max, deadline);
    for (const line of run.lines) {
      const c = canonicalSmiles(rdkit, line);
      if (!c || seen.has(c)) continue;
      seen.add(c);
      for (const form of withEZForms(rdkit, c, max - isomers.length)) {
        isomers.push(form);
        onIsomer?.(form);
      }
      // shortcut: a formula with exactly `max` structures is reported as "at least", fine for a display cap
      if (isomers.length >= max) return { isomers: isomers.slice(0, max), complete: false };
    }
    if (Date.now() > deadline) return { isomers, complete: false };
    complete = run.complete;
  }
  return { isomers, complete };
}
