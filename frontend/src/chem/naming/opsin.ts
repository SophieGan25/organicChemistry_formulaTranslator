// Test helper: OPSIN (name → SMILES) as an independent check of our names. Never shipped in the app.
// The JAR is fetched by `npm run setup:opsin`; tests that need it are skipped when it is missing.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

export const OPSIN_JAR = "tools/opsin-cli.jar";
export const hasOpsin = () => existsSync(OPSIN_JAR);

/** One SMILES per name, or null where OPSIN cannot read the name. */
export function opsinSmiles(names: string[]): (string | null)[] {
  const r = spawnSync("java", ["-jar", OPSIN_JAR, "-osmi"], { input: names.join("\n") + "\n", encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`OPSIN failed: ${r.stderr.slice(0, 500)}`);
  const lines = r.stdout.split(/\r?\n/);
  return names.map((_, i) => lines[i]?.trim() || null);
}
