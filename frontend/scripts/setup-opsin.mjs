// Downloads the pinned OPSIN command-line JAR used by the cross-check tests (needs Java to run).
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const URL = "https://github.com/dan2097/opsin/releases/download/opsin-2.10.0/opsin-cli-2.10.0-jar-with-dependencies.jar";
const SHA256 = "300f6635384eb0971c5c9814cadd8de7f68c12d8e646650e1253a4056d8caf45";

const bytes = Buffer.from(await (await fetch(URL)).arrayBuffer());
const sum = createHash("sha256").update(bytes).digest("hex");
if (sum !== SHA256) throw new Error(`OPSIN JAR checksum mismatch: ${sum}`);
mkdirSync("tools", { recursive: true });
writeFileSync("tools/opsin-cli.jar", bytes);
console.log("tools/opsin-cli.jar ready");
