// Phase 0 check page: molecular formula → isomers, drawn with RDKit.js.
// Replaced by the real UI (InputBox, ResultCard, IsomerList …) in phase 2.
import { useState } from "react";
import { getBrowserRDKit } from "./chem/rdkit.browser";
import { requestIsomers } from "./chem/isomers/isomerClient";
import { isSurgeFormula } from "./chem/isomers/surgeRun";
import { MAX_ISOMERS } from "./chem/isomers/isomers";
import { graphFromSmiles } from "./chem/graph";
import { nameStructure } from "./chem/naming/namer";
import { nameText, renderName } from "./chem/names/render";

interface Row {
  smiles: string;
  svg: string;
  /** IUPAC name, when the namer covers this structure already */
  name: string | null;
}

export default function App() {
  const [formula, setFormula] = useState("C5H10");
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("");

  async function convert(e: React.FormEvent) {
    e.preventDefault();
    const f = formula.trim();
    if (!isSurgeFormula(f)) {
      setStatus(`We could not read "${f}" as a molecular formula.`);
      setRows([]);
      return;
    }
    setStatus("Working …");
    try {
      const [rdkit, result] = await Promise.all([getBrowserRDKit(), requestIsomers(f)]);
      setRows(
        result.isomers.map((smiles) => {
          const mol = rdkit.get_mol(smiles)!;
          try {
            const g = graphFromSmiles(rdkit, smiles);
            const named = g ? nameStructure(g) : null;
            const name = named?.ok ? nameText(renderName(named.name, "en")) : null;
            return { smiles, svg: mol.get_svg(160, 120), name };
          } finally {
            mol.delete();
          }
        }),
      );
      const n = result.isomers.length;
      setStatus(
        result.complete
          ? `${f} has ${n} possible structure${n === 1 ? "" : "s"}.`
          : `At least ${MAX_ISOMERS} possible structures. Here are the first ${n}.`,
      );
    } catch (err) {
      setStatus(`Something went wrong: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <main>
      <h1>Chemical Formula Translator</h1>
      <form onSubmit={convert}>
        <label htmlFor="formula">Molecular formula</label>{" "}
        <input id="formula" value={formula} onChange={(e) => setFormula(e.target.value)} autoComplete="off" />{" "}
        <button type="submit">Convert</button>
      </form>
      <p role="status" data-testid="status">
        {status}
      </p>
      <ul className="isomers">
        {rows.map((r) => (
          <li key={r.smiles}>
            <figure>
              <div role="img" aria-label={r.name ?? r.smiles} dangerouslySetInnerHTML={{ __html: r.svg }} />
              <figcaption>
                {r.name && <strong>{r.name}</strong>} <code>{r.smiles}</code>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </main>
  );
}
