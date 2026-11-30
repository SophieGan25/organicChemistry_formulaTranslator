// One shared RDKit.js instance per thread (page, worker, or Node in tests).
import initRDKitModule, { type MainModule as RDKitModule } from "@rdkit/rdkit";

let instance: Promise<RDKitModule> | undefined;

/** `wasmUrl`: where the browser fetches RDKit_minimal.wasm (see rdkit.browser.ts). Node needs none. */
export function getRDKit(wasmUrl?: string): Promise<RDKitModule> {
  instance ??= initRDKitModule(wasmUrl ? { locateFile: () => wasmUrl } : undefined).then((rdkit) => {
    rdkit.disable_logging(); // typed text is tried as SMILES (§4.2); text that is none must not fill the console
    return rdkit;
  });
  return instance;
}

/** Canonical isomeric SMILES, or null when RDKit cannot read the input. */
export function canonicalSmiles(rdkit: RDKitModule, smiles: string): string | null {
  const mol = rdkit.get_mol(smiles);
  if (!mol) return null;
  try {
    return mol.is_valid() ? mol.get_smiles() : null;
  } finally {
    mol.delete();
  }
}
