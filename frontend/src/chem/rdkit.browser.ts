// Browser entry for RDKit.js: Vite serves the WebAssembly file and gives its URL.
import wasmUrl from "@rdkit/rdkit/RDKit_minimal.wasm?url";
import { getRDKit } from "./rdkit";

export const getBrowserRDKit = () => getRDKit(wasmUrl);
