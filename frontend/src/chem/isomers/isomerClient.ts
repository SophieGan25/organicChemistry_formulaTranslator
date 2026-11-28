// Page side of the isomer worker. Guarantees an answer within ISOMER_TIMEOUT_MS (+ grace),
// because Surge can compute for minutes without printing, which no check inside the worker can stop.
import { ISOMER_TIMEOUT_MS, type IsomerResult } from "./isomers";
import type { WorkerMessage } from "./isomers.worker";

const GRACE_MS = 500;
const LOAD_TIMEOUT_MS = 20_000; // RDKit.js + Surge must load within this, even on a slow school network

// One worker is kept warm, so RDKit.js loads once and not for every formula.
// A worker that had to be stopped is thrown away, and the next request starts a new one.
let warm: Worker | undefined;
let cancelRunning: (() => void) | undefined;

export function requestIsomers(formula: string): Promise<IsomerResult> {
  cancelRunning?.(); // a newer request replaces one that is still running
  const worker = (warm ??= new Worker(new URL("./isomers.worker.ts", import.meta.url), { type: "module" }));
  const isomers: string[] = [];

  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined = undefined;
    const settle = (keepWorker: boolean, finish: () => void) => {
      clearTimeout(timer);
      cancelRunning = undefined;
      worker.onmessage = worker.onerror = null;
      if (!keepWorker) {
        worker.terminate();
        if (warm === worker) warm = undefined;
      }
      finish();
    };
    const partial = () => settle(false, () => resolve({ isomers, complete: false }));
    cancelRunning = partial;
    timer = setTimeout(() => settle(false, () => reject(new Error("isomer generator did not load"))), LOAD_TIMEOUT_MS);

    worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
      const m = e.data;
      if (m.type === "ready") {
        clearTimeout(timer);
        timer = setTimeout(partial, ISOMER_TIMEOUT_MS + GRACE_MS);
      } else if (m.type === "isomer") isomers.push(m.smiles);
      else if (m.type === "done") settle(true, () => resolve({ isomers, complete: m.complete }));
      else settle(false, () => reject(new Error(m.message)));
    };
    worker.onerror = (e) => settle(false, () => reject(new Error(e.message)));
    worker.postMessage({ formula });
  });
}
