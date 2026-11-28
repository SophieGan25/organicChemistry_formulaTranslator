// Phase 0 check page: molecular formula → isomers, drawn with RDKit.js.
// Replaced by the real UI (InputBox, ResultCard, IsomerList …) in phase 2.
import { useRef, useState } from "react";
import { getBrowserRDKit } from "./chem/rdkit.browser";
import { requestIsomers } from "./chem/isomers/isomerClient";
import { FORMULA_IMPOSSIBLE, FORMULA_TOO_LARGE, isSurgeFormula } from "./chem/isomers/surgeRun";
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
  const latest = useRef(0); // number of the newest conversion; older ones are ignored when they finish

  async function convert(e: React.FormEvent) {
    e.preventDefault();
    const f = formula.trim();
    if (!isSurgeFormula(f)) {
      setStatus(`We could not read "${f}" as a molecular formula.`);
      setRows([]);
      return;
    }
    setStatus("Working …");
    const request = ++latest.current;
    try {
      const [rdkit, result] = await Promise.all([getBrowserRDKit(), requestIsomers(f)]);
      if (request !== latest.current) return; // a newer conversion has started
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
      const structures = `structure${n === 1 ? "" : "s"}`;
      if (!result.complete && n === 0) setStatus(`${f} has too many possible structures to list. Type a structural formula or a name instead.`);
      else if (!result.complete) setStatus(`${f} has more than ${n} possible ${structures}. Here ${n === 1 ? "is" : "are"} the first ${n}.`);
      else if (n === 0) setStatus(`No structure is possible for ${f}.`);
      else setStatus(`${f} has ${n} possible ${structures}.`);
    } catch (err) {
      if (request !== latest.current) return;
      const message = err instanceof Error ? err.message : String(err);
      setRows([]);
      if (message === FORMULA_IMPOSSIBLE) setStatus(`No structure is possible for ${f}: the number of hydrogen atoms does not fit.`);
      else if (message === FORMULA_TOO_LARGE) setStatus(`${f} is too large. Structures can be listed for up to 63 atoms other than hydrogen.`);
      else setStatus(`Something went wrong: ${message}`);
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
