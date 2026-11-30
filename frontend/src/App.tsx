// Molecular formula → every possible structure, drawn and named.
// One structure is open at a time (§4.4): its details drop down under its row, and a second click closes them.
// Still to come from the plan: name and SMILES input, the Structure Builder, the Explanation panel, exports.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { getBrowserRDKit } from "./chem/rdkit.browser";
import { requestIsomers } from "./chem/isomers/isomerClient";
import { FORMULA_IMPOSSIBLE, FORMULA_TOO_LARGE, isSurgeFormula } from "./chem/isomers/surgeRun";
import { graphFromSmiles } from "./chem/graph";
import { nameStructure, type NameNode } from "./chem/naming/namer";
import { nameText, renderName, type NameStyle, type Segment } from "./chem/names/render";
import type { Lang } from "./chem/names/tables";
import { condensedFormula } from "./chem/condensed";
import { structureSvg } from "./chem/draw";
import { TEXT, type Status } from "./text";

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
// §4.10: the language and the name style are the only things the app keeps in the browser
function saved<T extends string>(key: string, options: readonly T[]): T | undefined {
  try {
    const value = localStorage.getItem(key);
    return options.find((o) => o === value);
  } catch {
    return undefined; // storage is switched off
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage is switched off: the choice holds for this visit
  }
}

/** C5H10 with its counts as subscripts */
const Formula = ({ f }: { f: string }) => <>{f.split(/(\d+)/).map((part, i) => (i % 2 ? <sub key={i}>{part}</sub> : part))}</>;

/** A name coloured like its drawing. `formula`: the text is a formula, so its counts are subscripts. */
const Name = ({ segments, formula = false }: { segments: Pick<Segment, "text" | "role">[]; formula?: boolean }) => (
  <>
    {segments.map((s, i) => (
      <span key={i} className={s.role === "parent" ? PARENT : SIDE}>
        {formula ? <Formula f={s.text} /> : s.text}
      </span>
    ))}
  </>
);

/** A row of choices; the chosen one is filled */
function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full border border-ink/40 p-0.5">
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className="h-10 cursor-pointer rounded-full px-3.5 text-sm font-medium transition-ui not-aria-pressed:hover:bg-ink/8 aria-pressed:bg-ink aria-pressed:text-white pointer-fine:h-8"
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Detail({ rdkit, row, lang, style }: { rdkit: RDKitModule; row: Row; lang: Lang; style: NameStyle }) {
  const t = TEXT[lang];
  const { name, smiles } = row;
  const drawn = useMemo(() => {
    const marks = name && renderName(name, "en"); // the atoms of each name part are the same in every language
    const g = graphFromSmiles(rdkit, smiles);
    return {
      skeletal: structureSvg(rdkit, smiles, marks, 440, 300),
      displayed: structureSvg(rdkit, smiles, marks, 440, 300, true),
      condensed: g && condensedFormula(g, name),
    };
  }, [rdkit, smiles, name]);
  const shown = name && renderName(name, lang, style);
  const title = shown ? nameText(shown) : smiles;
  const other = name && nameText(renderName(name, lang, style === "current" ? "older" : "current"));
  const facts: [label: string, value: string, className?: string][] = [];
  if (name) facts.push([t.otherLanguage, nameText(renderName(name, lang === "en" ? "de" : "en", style))]);
  facts.push(["SMILES", smiles, "font-mono text-[15px]"]);

  return (
    <div className="animate-fade rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
        <div className="md:col-span-2 xl:col-span-1">
          <h3 className="text-[28px] leading-tight tracking-tight wrap-anywhere">{shown ? <Name segments={shown} /> : t.notNamedHeading}</h3>
          {other && other !== title && (
            <p className="mt-1 text-sm text-muted">
              {t.alsoWritten}: {other}
            </p>
          )}
          {name && shown ? (
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span className="flex items-center gap-2">
                <i className="size-3 rounded-full bg-action/30" aria-hidden="true" />
                <span className={PARENT}>{name.kind === "ring" ? t.mainRing : t.mainChain}</span>
              </span>
              {shown.some((s) => s.role === "substituent") && (
                <span className="flex items-center gap-2">
                  <i className="size-3 rounded-full bg-side/50" aria-hidden="true" />
                  <span className={SIDE}>{t.sideGroup}</span>
                </span>
              )}
            </p>
          ) : (
            <p className="mt-3">{t.noSteps}</p>
          )}
          {[...new Set(name?.stereo.map((s) => s.ez))].sort().map((letter) => (
            <p key={letter} className="mt-3">
              {t.ez[letter]}
            </p>
          ))}
          <p className="mt-5 text-sm text-muted">{t.condensed}</p>
          {drawn.condensed ? (
            <p className="mt-0.5 text-xl wrap-anywhere">
              {name ? <Name segments={drawn.condensed} formula /> : <Formula f={drawn.condensed.map((p) => p.text).join("")} />}
            </p>
          ) : (
            <p className="mt-0.5">{t.noCondensed}</p>
          )}
          <dl className="mt-4">
            {facts.map(([label, value, className = ""]) => (
              <div key={label} className="flex items-baseline justify-between gap-6 border-t border-line py-2.5">
                <dt className="shrink-0 text-sm text-muted">{label}</dt>
                <dd className={`text-right wrap-anywhere ${className}`}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {(["skeletal", "displayed"] as const).map((kind) => (
          <figure key={kind}>
            <figcaption className="text-sm text-muted">{t[kind]}</figcaption>
            <div className="drawing mt-1" role="img" aria-label={`${t[kind]}: ${title}`} dangerouslySetInnerHTML={{ __html: drawn[kind] }} />
          </figure>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState<Lang>(
    // §4.8: on the first visit the browser language decides
    () => saved("lang", ["en", "de"] as const) ?? (navigator.language.startsWith("de") ? "de" : "en"),
  );
  const [style, setStyle] = useState<NameStyle>(() => saved("nameStyle", ["current", "older"] as const) ?? "current");
  const [input, setInput] = useState(FIRST);
  const [rdkit, setRdkit] = useState<RDKitModule>();
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: "working", text: FIRST, n: 0 });
  const latest = useRef(0); // number of the newest conversion; older ones are ignored when they finish
  const t = TEXT[lang];

  const show = (result: Status, found: Row[] = []) => {
    setStatus(result);
    setRows(found);
    setOpen(null);
    setBusy(false);
  };

  function convert(text: string) {
    const f = text.trim();
    if (!isSurgeFormula(f)) {
      ++latest.current; // a conversion that is still running must not replace this message
      return show({ kind: "unreadable", text: f, n: 0 });
    }
    setBusy(true);
    setStatus({ kind: "working", text: f, n: 0 });
    void load(f);
  }

  async function load(f: string) {
    const request = ++latest.current;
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
      show({ kind: result.complete ? (n ? "found" : "none") : "more", text: f, n }, found);
    } catch (err) {
      if (request !== latest.current) return;
      const message = err instanceof Error ? err.message : String(err);
      if (message === FORMULA_IMPOSSIBLE) show({ kind: "impossible", text: f, n: 0 });
      else if (message === FORMULA_TOO_LARGE) show({ kind: "tooLarge", text: f, n: 0 });
      else show({ kind: "error", text: message, n: 0 });
    }
  }

  useEffect(() => void load(FIRST), []); // once, on load

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.title;
  }, [lang, t]);

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-10 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        {t.skip}
      </a>
      <header className="border-b border-line bg-surface">
        <div className={`${WRAP} flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5`}>
          <p className="flex items-center gap-2.5 text-lg font-medium tracking-tight">
            {/* methylbenzene: the ring is the main chain (blue), the methyl group the side group (orange) */}
            <svg className="size-6" viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path className="stroke-action" d="M10 6l6.06 3.5v7L10 20l-6.06-3.5v-7z" />
              <path className="stroke-side" d="M16.06 9.5l4.3-2.5" />
            </svg>
            {t.brand}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Switch
              label={t.nameStyle}
              value={style}
              options={[
                ["current", t.styles.current],
                ["older", t.styles.older],
              ]}
              onChange={(v) => {
                setStyle(v);
                save("nameStyle", v);
              }}
            />
            <Switch
              label={t.language}
              value={lang}
              options={[
                ["en", "EN"],
                ["de", "DE"],
              ]}
              onChange={(v) => {
                setLang(v);
                save("lang", v);
              }}
            />
          </div>
        </div>
      </header>

      <main id="main" className={`${WRAP} flex-1 pt-10 pb-16`}>
        <h1 className="max-w-4xl animate-rise text-4xl text-balance leading-[1.05] font-medium tracking-[-0.03em] sm:text-5xl">
          {t.heading}
        </h1>
        <p className="mt-4 max-w-[62ch] animate-rise text-lg [animation-delay:80ms]">
          {t.lead(<Formula f="C5H10" />)}
        </p>
        <form
          className="mt-7 animate-rise [animation-delay:160ms]"
          onSubmit={(e) => {
            e.preventDefault();
            convert(input);
          }}
        >
          <label htmlFor="formula" className="text-sm font-medium">
            {t.formula}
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
              {t.convert}
            </button>
          </div>
        </form>
        <div className="mt-4 flex animate-rise flex-wrap items-center gap-2 [animation-delay:160ms]">
          <span className="mr-1 text-sm text-muted">{t.examples}</span>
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
            {t.structures}
          </h2>
          <p role="status" data-testid="status" className="min-h-8 text-2xl leading-8 font-medium tracking-tight">
            {t.status(status, <Formula f={status.text} />)}
          </p>
          <ul
            aria-busy={busy}
            // dense: the open details take a full row under their card, and the cards after it stay in place
            className={`mt-6 grid grid-flow-row-dense gap-3 transition-opacity duration-150 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${busy ? "opacity-50" : ""}`}
          >
            {busy && rows.length === 0
              ? Array.from({ length: 8 }, (_, i) => <li key={i} className="h-24 animate-pulse rounded-xl bg-ink/5 sm:h-56" />)
              : rows.map((r, i) => {
                  const title = r.name ? nameText(renderName(r.name, lang, style)) : r.smiles;
                  return (
                    <Fragment key={r.smiles}>
                      <li>
                        <button
                          type="button"
                          aria-expanded={i === open}
                          onClick={() => setOpen(i === open ? null : i)}
                          className="group flex h-full w-full cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left transition-ui hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-[0_8px_24px_rgb(22_25_29/0.08)] active:translate-y-0 aria-expanded:border-action aria-expanded:ring-1 aria-expanded:ring-action sm:flex-col sm:items-stretch sm:gap-2"
                        >
                          <span className="drawing block w-24 shrink-0 sm:w-full" aria-hidden="true" dangerouslySetInnerHTML={{ __html: r.thumb }} />
                          <span className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none sm:px-1 sm:pb-1">
                            <span className="min-w-0 flex-1 leading-snug font-medium wrap-anywhere">
                              {r.name ? title : <code className="font-mono text-[15px]">{title}</code>}
                              {!r.name && <span className="block text-sm font-normal text-muted">{t.notNamed}</span>}
                            </span>
                            <svg
                              className="size-5 shrink-0 text-muted transition-[rotate] duration-150 group-aria-expanded:rotate-180"
                              viewBox="0 0 20 20"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M5 7.5l5 5 5-5" />
                            </svg>
                          </span>
                        </button>
                      </li>
                      {i === open && rdkit && (
                        <li className="col-span-full">
                          <Detail rdkit={rdkit} row={r} lang={lang} style={style} />
                        </li>
                      )}
                    </Fragment>
                  );
                })}
          </ul>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={`${WRAP} flex flex-wrap justify-between gap-x-8 gap-y-2 py-6 text-sm text-muted`}>
          <p>{t.privacy}</p>
          <p>
            {t.credits(
              <a className="underline underline-offset-2 hover:text-ink" href="https://github.com/StructureGenerator/surge">
                Surge
              </a>,
              <a className="underline underline-offset-2 hover:text-ink" href="https://www.rdkit.org/">
                RDKit
              </a>,
            )}
          </p>
        </div>
      </footer>
    </div>
  );
}
