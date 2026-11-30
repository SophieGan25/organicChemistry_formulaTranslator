// Development aid, not a test of behaviour: writes the names the namer gives for the SMILES in NAMES_FOR
// (separated by spaces) to the file NAMES_OUT, as rows for naming/reference.ts, with what OPSIN and our parser read back.
//   NAMES_FOR="CCOC CC=O" NAMES_OUT=names.txt npx vitest run scripts/names.test.ts
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { graphFromSmiles } from "../src/chem/graph";
import { nameText, renderName } from "../src/chem/names/render";
import { readName } from "../src/chem/names/parse";
import { nameStructure } from "../src/chem/naming/namer";
import { hasOpsin, opsinSmiles } from "../src/chem/naming/opsin";
import { canonicalSmiles, getRDKit } from "../src/chem/rdkit";

it.skipIf(!process.env.NAMES_FOR)("prints names", async () => {
  const rdkit = await getRDKit();
  const rows = process.env.NAMES_FOR!.split(/\s+/).filter(Boolean).map((smiles) => {
    const g = graphFromSmiles(rdkit, smiles);
    const r = g ? nameStructure(g) : null;
    if (!r?.ok) return { smiles, names: [] as string[], why: r ? r.reason : "not readable" };
    return { smiles, names: [nameText(renderName(r.name, "en")), nameText(renderName(r.name, "de")), nameText(renderName(r.name, "en", "older")), nameText(renderName(r.name, "de", "older"))], why: "" };
  });
  const named = rows.filter((r) => r.names.length);
  const back = hasOpsin() ? opsinSmiles(named.flatMap((r) => [r.names[0], r.names[2]])) : [];
  const lines = rows.map((r) => {
    if (!r.names.length) return `${r.smiles}\t-- ${r.why}`;
    const i = named.indexOf(r);
    const want = canonicalSmiles(rdkit, r.smiles);
    const opsin = [0, 1].map((k) => (back[2 * i + k] && canonicalSmiles(rdkit, back[2 * i + k]!) === want ? "ok" : `OPSIN:${back[2 * i + k] ?? "?"}`)).join("/");
    // our own parser must read all four names back as the same structure
    const own = r.names.map((name) => (readName(rdkit, name)?.smiles.some((s) => canonicalSmiles(rdkit, s.replace(/[/\\]/g, "")) === canonicalSmiles(rdkit, r.smiles.replace(/[/\\]/g, ""))) ? "ok" : "NO")).join("/");
    return `["${r.smiles.replace(/\\/g, "\\\\")}","${r.names.join('","')}"],\t// opsin ${opsin} parser ${own}`;
  });
  writeFileSync(process.env.NAMES_OUT ?? "names.txt", lines.join("\n") + "\n");
}, 120_000);
