// Web Worker: runs RDKit.js + Surge off the page, so the page stays responsive
// and can stop generation at once with worker.terminate().
import { getBrowserRDKit } from "../rdkit.browser";
import { generateIsomers, ISOMER_TIMEOUT_MS } from "./isomers";

export type WorkerMessage =
  | { type: "ready" }
  | { type: "isomer"; smiles: string }
  | { type: "done"; complete: boolean }
  | { type: "error"; message: string };

const post = (m: WorkerMessage) => self.postMessage(m);

self.onmessage = async (e: MessageEvent<{ formula: string }>) => {
  try {
    const rdkit = await getBrowserRDKit();
    post({ type: "ready" }); // the time limit starts now, not while RDKit.js loads
    const r = await generateIsomers(rdkit, e.data.formula, undefined, Date.now() + ISOMER_TIMEOUT_MS, (smiles) =>
      post({ type: "isomer", smiles }),
    );
    post({ type: "done", complete: r.complete });
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
