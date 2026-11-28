// Molecular formula → every possible structure, drawn and named.
// One structure is open at a time (§4.4): beside the list on a wide screen, under its row on a narrow one.
// Still to come from the plan: name and SMILES input, the Structure Builder, the Explanation panel, EN | DE, exports.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { getBrowserRDKit } from "./chem/rdkit.browser";
import { requestIsomers } from "./chem/isomers/isomerClient";
import { FORMULA_IMPOSSIBLE, FORMULA_TOO_LARGE, isSurgeFormula } from "./chem/isomers/surgeRun";
import { graphFromSmiles } from "./chem/graph";
import { nameStructure, type NameNode } from "./chem/naming/namer";
import { nameText, renderName, type Segment } from "./chem/names/render";
import { structureSvg } from "./chem/draw";

const EXAMPLES = ["C4H10", "C4H8", "C5H10", "C6H14", "C4H9Cl", "C3H8O"];
const FIRST = "C5H10"; // converted on load, so the page opens on real structures and not on an empty frame

interface Row {
  smiles: string;
  /** null when the namer does not cover this structure yet (§6, "Later") */
  name: NameNode | null;
  thumb: string;
}

const WRAP = "mx-auto w-full max-w-[90rem] px-6 md:px-12 xl:px-20";
// §4.7: colour is never the only cue. The main chain is also bold, a side group also has a dashed underline.
const PARENT = "font-bold text-action";
const SIDE = "text-side-ink underline decoration-side decoration-dashed decoration-2 underline-offset-4";
// §4.4: E and Z never appear without their meaning
const EZ = {
  E: "E = entgegen (opposite): the higher-priority groups are on opposite sides of the double bond.",
  Z: "Z = zusammen (together): the higher-priority groups are on the same side of the double bond.",
};

const working = (f: string) => (
  <>
    Working on <Formula f={f} /> …
  </>
);


/** C5H10 with its counts as subscripts */
const Formula = ({ f }: { f: string }) => <>{f.split(/(\d+)/).map((part, i) => (i % 2 ? <sub key={i}>{part}</sub> : part))}</>;

/** A name coloured like its drawing */
const Name = ({ segments }: { segments: Segment[] }) => (
  <>
    {segments.map((s, i) => (
      <span key={i} className={s.role === "parent" ? PARENT : SIDE}>
        {s.text}
      </span>
    ))}
  </>
);

function Detail({ rdkit, row }: { rdkit: RDKitModule; row: Row }) {
  const { name, smiles } = row;
  const en = useMemo(() => name && renderName(name, "en"), [name]);
  const svg = useMemo(() => structureSvg(rdkit, smiles, en, 480, 300), [rdkit, smiles, en]);
  const older = name && nameText(renderName(name, "en", "older"));
  const facts: [label: string, value: string, className?: string][] = [];
  if (name && en) {
    facts.push(["German name", nameText(renderName(name, "de"))]);
    if (older && older !== nameText(en)) facts.push(["Older style", older]);
  }
  facts.push(["SMILES", smiles, "font-mono text-[15px]"]);

  return (
    <div className="animate-fade rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="drawing" role="img" aria-label={`Skeletal formula of ${en ? nameText(en) : smiles}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <h3 className="mt-4 text-[28px] leading-tight tracking-tight wrap-anywhere">{en ? <Name segments={en} /> : "Not named yet"}</h3>
      {name && en ? (
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span className="flex items-center gap-2">
            <i className="size-3 rounded-full bg-action/30" aria-hidden="true" />
            <span className={PARENT}>{name.kind === "ring" ? "main ring" : "main chain"}</span>
          </span>
          {en.some((s) => s.role === "substituent") && (
            <span className="flex items-center gap-2">
              <i className="size-3 rounded-full bg-side/50" aria-hidden="true" />
              <span className={SIDE}>side group</span>
            </span>
          )}
        </p>
      ) : (
        <p className="mt-3">Step-by-step naming isn’t available for this compound class yet.</p>
      )}
      {[...new Set(name?.stereo.map((s) => s.ez))].sort().map((letter) => (
        <p key={letter} className="mt-3">
          {EZ[letter]}
        </p>
      ))}
      <dl className="mt-5">
        {facts.map(([label, value, className = ""]) => (
          <div key={label} className="flex items-baseline justify-between gap-6 border-t border-line py-2.5">
            <dt className="shrink-0 text-sm text-muted">{label}</dt>
            <dd className={`text-right wrap-anywhere ${className}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function App() {
  const [input, setInput] = useState(FIRST);
  const [rdkit, setRdkit] = useState<RDKitModule>();
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(0);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState<ReactNode>(() => working(FIRST));
  const latest = useRef(0); // number of the newest conversion; older ones are ignored when they finish

  const show = (message: ReactNode, found: Row[] = []) => {
    setStatus(message);
    setRows(found);
    setOpen(0);
    setBusy(false);
  };

  function convert(text: string) {
    const f = text.trim();
    if (!isSurgeFormula(f)) {
      ++latest.current; // a conversion that is still running must not replace this message
      return show(<>We could not read “{f}” as a molecular formula.</>);
    }
    setBusy(true);
    setStatus(working(f));
    void load(f);
  }

  async function load(f: string) {
    const request = ++latest.current;
    const F = <Formula f={f} />;
    try {
      const [kit, result] = await Promise.all([getBrowserRDKit(), requestIsomers(f)]);
      if (request !== latest.current) return; // a newer conversion has started
      setRdkit(kit);
      const found = result.isomers.map((smiles): Row => {
        const g = graphFromSmiles(kit, smiles);
        const named = g ? nameStructure(g) : null;
        const name = named?.ok ? named.name : null;
        return { smiles, name, thumb: structureSvg(kit, smiles, name && renderName(name, "en"), 240, 150) };
      });
      const n = found.length;
      const structures = `structure${n === 1 ? "" : "s"}`;
      if (!result.complete && n === 0) show(<>{F} has too many possible structures to list.</>);
      else if (!result.complete)
        show(
          <>
            {F} has more than {n} possible {structures}. Here {n === 1 ? "is the first" : `are the first ${n}`}.
          </>,
          found,
        );
      else if (n === 0) show(<>No structure is possible for {F}.</>);
      else
        show(
          <>
            {F} has {n} possible {structures}.
          </>,
          found,
        );
    } catch (err) {
      if (request !== latest.current) return;
      const message = err instanceof Error ? err.message : String(err);
      if (message === FORMULA_IMPOSSIBLE) show(<>No structure is possible for {F}: the number of hydrogen atoms does not fit.</>);
      else if (message === FORMULA_TOO_LARGE) show(<>{F} is too large. Structures can be listed for up to 63 atoms other than hydrogen.</>);
      else show(<>Something went wrong: {message}</>);
    }
  }

  useEffect(() => void load(FIRST), []); // once, on load

  const detail = rdkit && rows[open] && <Detail key={rows[open].smiles} rdkit={rdkit} row={rows[open]} />;

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-10 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="border-b border-line bg-surface">
        <div className={`${WRAP} flex h-16 items-center`}>
          <p className="flex items-center gap-2.5 text-lg font-medium tracking-tight">
            {/* methylbenzene: the ring is the main chain (blue), the methyl group the side group (orange) */}
            <svg className="size-6" viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path className="stroke-action" d="M10 6l6.06 3.5v7L10 20l-6.06-3.5v-7z" />
              <path className="stroke-side" d="M16.06 9.5l4.3-2.5" />
            </svg>
            Formula Translator
          </p>
        </div>
      </header>

      <main id="main" className={`${WRAP} flex-1 pt-10 pb-16`}>
        <h1 className="max-w-4xl animate-rise text-4xl text-balance leading-[1.05] font-medium tracking-[-0.03em] sm:text-5xl">
          The formula translator for chemistry class
        </h1>
        <p className="mt-4 max-w-[62ch] animate-rise text-lg [animation-delay:80ms]">
          Type a molecular formula such as <Formula f="C5H10" />. You see every possible structure, drawn and named by the IUPAC rules, up to 50
          per formula.
        </p>
        <form
          className="mt-7 animate-rise [animation-delay:160ms]"
          onSubmit={(e) => {
            e.preventDefault();
            convert(input);
          }}
        >
          <label htmlFor="formula" className="text-sm font-medium">
            Molecular formula
          </label>
          <div className="mt-2 flex max-w-xl gap-2">
            <input
              id="formula"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="h-13 min-w-0 flex-1 rounded-xl border border-ink/55 bg-surface px-4 text-lg transition-ui focus-visible:border-action"
            />
            <button
              type="submit"
              className="h-13 cursor-pointer rounded-xl bg-action px-6 font-medium text-white transition-ui hover:-translate-y-px hover:bg-action-strong active:translate-y-px active:scale-[.985]"
            >
              Convert
            </button>
          </div>
        </form>
        <div className="mt-4 flex animate-rise flex-wrap items-center gap-2 [animation-delay:160ms]">
          <span className="mr-1 text-sm text-muted">Try</span>
          {EXAMPLES.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setInput(f);
                convert(f);
              }}
              className="h-11 cursor-pointer rounded-full border border-ink/40 px-4 transition-ui hover:border-ink hover:bg-ink/5 active:scale-[.97] pointer-fine:h-9"
            >
              <Formula f={f} />
            </button>
          ))}
        </div>

        <section aria-labelledby="structures" className="mt-10">
          <h2 id="structures" className="sr-only">
            Possible structures
          </h2>
          <p role="status" data-testid="status" className="min-h-8 text-2xl leading-8 font-medium tracking-tight">
            {status}
          </p>
          <div className="mt-6 grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_22rem] lg:grid-cols-[minmax(0,1fr)_26rem] xl:grid-cols-[minmax(0,1fr)_30rem]">
            <ul aria-busy={busy} className={`grid gap-3 transition-opacity duration-150 lg:grid-cols-2 xl:grid-cols-3 ${busy ? "opacity-50" : ""}`}>
              {busy && rows.length === 0
                ? Array.from({ length: 6 }, (_, i) => <li key={i} className="h-24 animate-pulse rounded-xl bg-ink/5 lg:h-56" />)
                : rows.map((r, i) => {
                    const title = r.name ? nameText(renderName(r.name, "en")) : r.smiles;
                    return (
                      <li key={r.smiles}>
                        <button
                          type="button"
                          aria-current={i === open}
                          onClick={() => setOpen(i)}
                          className="flex w-full cursor-pointer items-center gap-4 rounded-xl border border-line bg-surface p-3 text-left transition-ui hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-[0_8px_24px_rgb(22_25_29/0.08)] active:translate-y-0 aria-[current=true]:border-action aria-[current=true]:ring-1 aria-[current=true]:ring-action lg:h-full lg:flex-col lg:items-stretch lg:gap-2"
                        >
                          <span className="drawing block w-28 shrink-0 lg:w-full" aria-hidden="true" dangerouslySetInnerHTML={{ __html: r.thumb }} />
                          <span className="min-w-0 leading-snug font-medium wrap-anywhere lg:px-1 lg:pb-1">
                            {r.name ? title : <code className="font-mono text-[15px]">{title}</code>}
                            {!r.name && <span className="block text-sm font-normal text-muted">not named yet</span>}
                          </span>
                        </button>
                        {i === open && <div className="mt-3 md:hidden">{detail}</div>}
                      </li>
                    );
                  })}
            </ul>
            <div className="sticky top-6 hidden md:block">{detail}</div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={`${WRAP} flex flex-wrap justify-between gap-x-8 gap-y-2 py-6 text-sm text-muted`}>
          <p>Runs in your browser. Nothing you type is sent to a server.</p>
          <p>
            Structures by{" "}
            <a className="underline underline-offset-2 hover:text-ink" href="https://github.com/StructureGenerator/surge">
              Surge
            </a>
            , drawings by{" "}
            <a className="underline underline-offset-2 hover:text-ink" href="https://www.rdkit.org/">
              RDKit
            </a>
            .
          </p>
        </div>
      </footer>
    </div>
  );
}
