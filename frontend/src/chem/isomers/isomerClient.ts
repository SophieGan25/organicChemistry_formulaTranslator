// Page side of the isomer worker. Guarantees an answer within ISOMER_TIMEOUT_MS (+ grace),
// because Surge can run for a long time without printing, which no in-worker check can stop.
import { ISOMER_TIMEOUT_MS, type IsomerResult } from "./isomers";
import type { WorkerMessage } from "./isomers.worker";

const GRACE_MS = 500;
const LOAD_TIMEOUT_MS = 20_000; // RDKit.js + Surge must load within this, even on a slow school network

export function requestIsomers(formula: string): Promise<IsomerResult> {
  const worker = new Worker(new URL("./isomers.worker.ts", import.meta.url), { type: "module" });
  const isomers: string[] = [];
  return new Promise((resolve, reject) => {
    let timer = setTimeout(() => {
      worker.terminate();
      reject(new Error("isomer generator did not load"));
    }, LOAD_TIMEOUT_MS);
    const finish = (complete: boolean) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ isomers, complete });
    };
    worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
      const m = e.data;
      if (m.type === "ready") {
        clearTimeout(timer);
        timer = setTimeout(() => finish(false), ISOMER_TIMEOUT_MS + GRACE_MS);
      } else if (m.type === "isomer") isomers.push(m.smiles);
      else if (m.type === "done") finish(m.complete);
      else {
        clearTimeout(timer);
        worker.terminate();
        reject(new Error(m.message));
      }
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      reject(new Error(e.message));
    };
    worker.postMessage({ formula });
  });
}
