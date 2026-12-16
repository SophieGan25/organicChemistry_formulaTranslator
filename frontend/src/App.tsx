// Formula or name → every possible structure, drawn, named and explained.
// "Enter as" buttons: a field for formulas and names (§4.2), the drawing editor, and the Structure Builder (§4.2.1). One is open at a time.
// One structure is open at a time (§4.4): its result card drops down under its row, and a second click closes it.
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { analyse, degreeOfUnsaturation, family, FAMILY_ORDER, type Family } from "./chem/analysis/analyse";
import { structureSvg } from "./chem/draw";
import { EXPLAIN } from "./chem/explain/texts";
import { graphFromSmiles } from "./chem/graph";
import { requestIsomers } from "./chem/isomers/isomerClient";
import { FORMULA_IMPOSSIBLE, FORMULA_TOO_LARGE, formulaCounts } from "./chem/isomers/surgeRun";
import { nameText, renderName, type NameStyle } from "./chem/names/render";
import type { Lang } from "./chem/names/tables";
import { nameStructure } from "./chem/naming/namer";
import { subscript } from "./chem/formulaText";
import { readAs, readInput, type Kind, type Option, type Reading } from "./chem/parsers/input";
import { getBrowserRDKit } from "./chem/rdkit.browser";
import { Builder } from "./components/Builder";
import { Draw } from "./components/Draw";
import { Detail, type Row } from "./components/Detail";
import { BUTTON, Chevron, Formula, PRIMARY, Prose, Switch } from "./components/ui";
import { TEXT, type Status } from "./text";

const EXAMPLES: Record<Lang, string[]> = {
  en: ["C5H10", "C4H9Cl", "CH3CH(CH3)CH3", "2-methylbut-2-ene", "ethyne", "toluene"],
  de: ["C5H10", "C4H9Cl", "CH3CH(CH3)CH3", "2-Methylbut-2-en", "Ethin", "Toluol"],
};
const FIRST = "C5H10"; // converted on load, so the page opens on real structures and not on an empty frame

const WRAP = "mx-auto w-full max-w-[90rem] px-6 md:px-12 xl:px-20";

// §4.10: the language, the name style and "Try it first" are the only things the app keeps in the browser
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

/** What is on screen below the input box */
interface Result {
  status: Status;
  /** how the input was read (§4.2); missing while nothing was read */
  read?: { kind: Kind; text: string; changes: Reading["changes"] };
  /** the structure comes from the Structure Builder, not from typed text */
  built?: boolean;
  /** "Did you mean …?" */
  options: Option[];
  rows: Row[];
}

function makeRow(rdkit: RDKitModule, smiles: string): Row | null {
  const g = graphFromSmiles(rdkit, smiles);
  if (!g) return null;
  const named = nameStructure(g);
  const name = named.ok ? named.name : null;
  return { smiles, g, name, steps: named.ok ? named.steps : [], analysis: analyse(g), thumb: structureSvg(rdkit, smiles, name && renderName(name, "en"), 240, 150) };
}

/** A formula keeps its subscripts; a name or SMILES is plain text */
const Shown = ({ text, kind }: { text: string; kind?: Kind }) => (kind === "molecular" || kind === "condensed" || (!kind && /^(?:[A-Z][a-z]?|\d|[()=#≡–-])+$/.test(text) && /\d/.test(text)) ? <Formula f={text} /> : <>{text}</>);

const ENTRIES = ["molecular", "condensed", "displayed", "skeletal", "name", "build"] as const;
type Entry = (typeof ENTRIES)[number];

export default function App() {
  const [lang, setLang] = useState<Lang>(
    // §4.8: on the first visit the browser language decides
    () => saved("lang", ["en", "de"] as const) ?? (navigator.language.startsWith("de") ? "de" : "en"),
  );
  const [style, setStyle] = useState<NameStyle>(() => saved("nameStyle", ["current", "older"] as const) ?? "current");
  const [tryFirst, setTryFirst] = useState(() => saved("tryFirst", ["on", "off"] as const) === "on");
  const [page, setPage] = useState(() => location.hash);
  const [rdkit, setRdkit] = useState<RDKitModule>();
  const [result, setResult] = useState<Result>({ status: { kind: "working", text: FIRST, n: 0 }, options: [], rows: [] });
  const [open, setOpen] = useState<string | null>(null);
  const [others, setOthers] = useState(false); // the group of structures without a name is open
  const [busy, setBusy] = useState(true);
  const [entry, setEntry] = useState<Entry | null>(null); // the "Enter as" button whose field or editor is open
  const [typed, setTyped] = useState("");
  const label = (e: Entry) => (e === "name" ? t.nameEntry : e === "build" ? t.build : t[e]);
  const open_ = (e: Entry) => {
    setTyped("");
    setEntry(entry === e ? null : e);
  };
  /** closes the open field or editor; focus goes back to its button, so keyboard users keep their place */
  const close = () => {
    if (entry) document.getElementById(`entry-${entry}`)?.focus({ preventScroll: true });
    setEntry(null);
  };
  const latest = useRef(0); // number of the newest conversion; older ones are ignored when they finish
  const t = TEXT[lang];
  const { status, rows } = result;

  const show = (next: Result) => {
    setResult(next);
    // one structure: its card is opened at once; a list: the user picks
    setOpen(next.rows.length === 1 ? next.rows[0].smiles : null);
    setOthers(next.rows.every((r) => !r.name));
    setBusy(false);
  };

  /** `kind`: the reading the user picked from "Did you mean …?" */
  async function convert(text: string, kind?: Kind) {
    const request = ++latest.current;
    setBusy(true);
    setResult((r) => ({ ...r, status: { kind: "working", text: text.trim(), n: 0 }, options: [] }));
    try {
      const kit = await getBrowserRDKit();
      if (request !== latest.current) return; // a newer conversion has started
      setRdkit(kit);
      const read = readInput(kit, text, kind);
      if (read.type === "unreadable") return show({ status: { kind: "unreadable", text: text.trim(), n: 0, element: read.element }, options: [], rows: [] });
      if (read.type === "outOfScope") return show({ status: { kind: "outOfScope", text: read.text, n: 0 }, options: [], rows: [] });
      if (read.type === "choose") return show({ status: { kind: "choose", text: text.trim(), n: 0 }, options: read.options, rows: [] });
      const { reading } = read;
      const how = { kind: reading.kind, text: reading.text, changes: reading.changes };
      if (reading.kind !== "molecular") return showStructures(kit, reading.smiles, how);

      const f = reading.text;
      try {
        const found = await requestIsomers(f);
        if (request !== latest.current) return;
        const made = found.isomers.flatMap((smiles) => makeRow(kit, smiles) ?? []);
        show({ status: { kind: found.complete ? (made.length ? "found" : "none") : "more", text: f, n: made.length }, read: how, options: [], rows: made });
      } catch (err) {
        if (request !== latest.current) return;
        const message = err instanceof Error ? err.message : String(err);
        const failed: Status["kind"] = message === FORMULA_IMPOSSIBLE ? "impossible" : message === FORMULA_TOO_LARGE ? "tooLarge" : "error";
        show({ status: { kind: failed, text: failed === "error" ? message : f, n: 0 }, read: how, options: [], rows: [] });
      }
    } catch (err) {
      if (request === latest.current) show({ status: { kind: "error", text: err instanceof Error ? err.message : String(err), n: 0 }, options: [], rows: [] });
    }
  }

  function showStructures(kit: RDKitModule, smiles: string[], how?: Result["read"]) {
    const made = smiles.flatMap((s) => makeRow(kit, s) ?? []);
    show({ status: { kind: how ? "read" : "built", text: how?.text ?? "", n: made.length }, read: how, options: [], rows: made });
  }

  // once, on load. The page starts in the "working" state, so the conversion itself can start after the first paint.
  useEffect(() => queueMicrotask(() => void convert(FIRST)), []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.title;
  }, [lang, t]);

  useEffect(() => {
    const onHash = () => setPage(location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // §4.4: rows are grouped by type. In a group: unbranched first, then fewer side groups, then by alphabet.
  // E and Z forms have the same name apart from the letter, so they stay next to each other.
  const groups = useMemo(() => {
    const title = (r: Row) => (r.name ? nameText(renderName(r.name, lang, style)) : r.smiles);
    const plain = (r: Row) => title(r).replace(/^\([^)]*\)-/, "");
    const byFamily = new Map<Family, Row[]>();
    for (const r of rows) {
      const f = family(r.analysis, !!r.name);
      byFamily.set(f, [...(byFamily.get(f) ?? []), r]);
    }
    return FAMILY_ORDER.flatMap((f) => {
      const list = byFamily.get(f);
      if (!list) return [];
      list.sort((a, b) => (a.name?.prefixes.length ?? 0) - (b.name?.prefixes.length ?? 0) || plain(a).localeCompare(plain(b), lang, { numeric: true }) || title(a).localeCompare(title(b)));
      return [{ family: f, rows: list.map((r) => ({ row: r, title: title(r) })) }];
    });
  }, [rows, lang, style]);
  const listed = status.kind === "found" || status.kind === "more"; // the rows are the isomers of a molecular formula
  const counts = listed ? formulaCounts(status.text) : null;

  const languages = (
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
  );
  if (page === "#privacy") return <Privacy lang={lang} languages={languages} />;

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-10 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        {t.skip}
      </a>
      <header className="border-b border-line bg-surface print:hidden">
        <div className={`${WRAP} flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5`}>
          <Brand lang={lang} />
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
            {languages}
          </div>
        </div>
      </header>

      <main id="main" className={`${WRAP} flex-1 pt-10 pb-16 print:p-0`}>
        <div className="print:hidden">
          <h1 className="max-w-4xl animate-rise text-4xl text-balance leading-[1.05] font-medium tracking-[-0.03em] sm:text-5xl">{t.heading}</h1>
          <p className="mt-4 max-w-[62ch] animate-rise text-lg [animation-delay:80ms]">{t.lead}</p>
          <h2 id="enter" className="mt-8 animate-rise text-sm font-medium tracking-wide text-muted uppercase [animation-delay:120ms]">
            {t.enterAs}
          </h2>
          {/* each way of entering a structure is a button; its field or editor drops down below the row (one at a time) */}
          <div role="group" aria-labelledby="enter" className="mt-3 grid animate-rise grid-cols-2 gap-2 [animation-delay:160ms] sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
            {ENTRIES.map((e) => (
              <button
                key={e}
                id={`entry-${e}`}
                type="button"
                aria-expanded={entry === e}
                aria-controls="entry"
                onClick={() => open_(e)}
                disabled={!rdkit}
                className={`group flex min-h-20 cursor-pointer items-start justify-between gap-2 rounded-xl border-2 p-3 text-left transition-ui active:scale-[.98] disabled:cursor-wait disabled:opacity-50 sm:p-4 ${
                  entry === e ? "border-action bg-action text-white" : "border-action/35 bg-surface hover:border-action hover:bg-action/5"
                }`}
              >
                <span className="min-w-0">
                  <span className="block leading-snug font-medium text-pretty hyphens-auto [overflow-wrap:anywhere]">{label(e)}</span>
                  <span className={`mt-1 block text-sm [overflow-wrap:anywhere] ${entry === e ? "text-white" : "text-muted"}`}>{e === "molecular" || e === "condensed" ? <Formula f={t.hints[e]} /> : t.hints[e]}</span>
                </span>
                <Chevron className="mt-1 hidden shrink-0 group-aria-expanded:rotate-180 min-[380px]:block" />
              </button>
            ))}
          </div>

          <div id="entry">
            {(entry === "molecular" || entry === "condensed" || entry === "name") && (
              <form
                className="mt-3 max-w-2xl animate-fade rounded-2xl border border-line bg-surface p-4 sm:p-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  // a formula button says what the text is, so it is read only as that kind; a name or SMILES is read as usual
                  void convert(typed, entry === "name" ? undefined : entry);
                  close();
                }}
              >
                <label htmlFor="entry-text" className="font-medium">
                  {label(entry)}
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {/* §4.2: no warnings while typing; the text is read only after "Convert" */}
                  <input
                    id="entry-text"
                    value={typed}
                    onChange={(e) => {
                      // counts become subscripts while typing; every digit stays one character, so the caret stays in place
                      const field = e.target;
                      const caret = field.selectionStart;
                      if (entry === "molecular" || entry === "condensed") {
                        const text = subscript(field.value);
                        if (text !== field.value) {
                          field.value = text;
                          field.setSelectionRange(caret, caret);
                        }
                      }
                      setTyped(field.value);
                    }}
                    aria-describedby="entry-help"
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus
                    className="h-13 min-w-0 flex-1 basis-56 rounded-xl border border-ink/55 bg-surface px-4 text-lg transition-ui focus-visible:border-action"
                  />
                  <button type="submit" disabled={!typed.trim()} className={`${PRIMARY} h-13 grow px-6 disabled:cursor-not-allowed disabled:opacity-50 sm:grow-0`}>
                    {t.convert}
                  </button>
                </div>
                <p id="entry-help" className="mt-2 text-sm text-muted">
                  <Prose>{t.help[entry]}</Prose>
                </p>
              </form>
            )}
            {(entry === "displayed" || entry === "skeletal") && rdkit && (
              <Draw
                lang={lang}
                heading={t[entry]}
                lead={t.draw[entry]}
                onClose={close}
                onShow={(smiles) => {
                  ++latest.current; // a conversion that is still running must not replace the drawn structure
                  // a drawing without E or Z stands for each form of its double bonds (§4.4)
                  showStructures(rdkit, readAs(rdkit, smiles, "smiles")?.smiles ?? []);
                  close();
                  document.getElementById("structures")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              />
            )}
            {entry === "build" && rdkit && (
              <Builder
                rdkit={rdkit}
                lang={lang}
                style={style}
                onClose={close}
                onShow={(smiles) => {
                  ++latest.current; // a conversion that is still running must not replace the built structure
                  showStructures(rdkit, [smiles]);
                  close();
                  document.getElementById("structures")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              />
            )}
          </div>

          <div className="mt-5 flex animate-rise flex-wrap items-center gap-2 [animation-delay:200ms]">
            <span className="w-full text-sm text-muted sm:mr-1 sm:w-auto">{t.examples}</span>
            {EXAMPLES[lang].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  close();
                  void convert(f);
                }}
                className="h-11 cursor-pointer rounded-full border border-ink/40 px-3 text-sm transition-ui hover:border-ink hover:bg-ink/5 active:scale-[.97] sm:px-4 sm:text-base pointer-fine:h-9"
              >
                <Shown text={f} />
              </button>
            ))}
          </div>
        </div>

        <section aria-labelledby="structures" className="mt-10 scroll-mt-4 print:mt-0">
          <h2 id="structures" className="sr-only">
            {t.structures}
          </h2>
          <div className="print:hidden">
            {result.read && !busy && (
              <p data-testid="read-as" className="mb-1 text-sm text-muted">
                {t.readAs(<Shown text={result.read.text} kind={result.read.kind} />, t.kinds[result.read.kind])}
                {result.read.changes.length > 0 && ` ${t.changed}: ${result.read.changes.map((c) => t.changes[c]).join(", ")}.`}
              </p>
            )}
            <p role="status" data-testid="status" className="min-h-8 max-w-5xl text-2xl leading-8 font-medium tracking-tight text-balance">
              {t.status(status, <Shown text={status.text} kind={result.read?.kind} />)}
            </p>
            {result.options.length > 0 && (
              <div role="group" aria-label={t.didYouMean} className="mt-4 flex flex-wrap items-center gap-2">
                <span className="mr-1">{t.didYouMean}</span>
                {result.options.map((o) => (
                  <button
                    key={o.text + (o.kind ?? "")}
                    type="button"
                    className={BUTTON}
                    onClick={() => {
                      void convert(o.text, o.kind);
                    }}
                  >
                    <Shown text={o.text} kind={o.kind} />
                    {o.kind && <span className="font-normal text-muted">({t.kinds[o.kind]})</span>}
                  </button>
                ))}
              </div>
            )}
            {status.kind === "unreadable" && (
              <p className="mt-4 flex flex-wrap items-center gap-3">
                {t.orBuild}
                <button type="button" className={BUTTON} disabled={!rdkit} onClick={() => {
                  setEntry("build");
                  document.getElementById("entry-build")?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}>
                  {t.build}
                </button>
              </p>
            )}
            {/* §4.4: why a formula has several answers, and what all of them share */}
            {listed && rows.length > 1 && counts && (
              <details className="mt-4 max-w-4xl rounded-xl border border-line bg-surface px-4 py-3">
                <summary className="cursor-pointer font-medium">{EXPLAIN[lang].isomers.title}</summary>
                <p className="mt-2">{EXPLAIN[lang].isomers.rule}</p>
                <p className="mt-2">
                  <Prose>{EXPLAIN[lang].isomers.example(status.text, groups.map((gr) => `${gr.rows.length} × ${EXPLAIN[lang].families[gr.family]}`).join(", "))}</Prose>
                </p>
                <p className="mt-2">{EXPLAIN[lang].isomers.dbe(degreeOfUnsaturation(counts))}</p>
              </details>
            )}
          </div>

          <div aria-busy={busy} className={`transition-opacity duration-150 ${busy ? "opacity-50" : ""}`}>
            {busy && rows.length === 0 && (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className="h-24 animate-pulse rounded-xl bg-ink/5 sm:h-56" />
                ))}
              </ul>
            )}
            {groups.map((group) => {
              const closed = group.family === "other" && !others && listed;
              return (
                <section key={group.family} aria-label={EXPLAIN[lang].families[group.family]} className="mt-6">
                  {listed &&
                    (group.family === "other" ? (
                      <h3 className="print:hidden">
                        <button type="button" aria-expanded={others} onClick={() => setOthers(!others)} className="group flex min-h-11 cursor-pointer items-center gap-2 text-left font-medium">
                          <Chevron className="text-muted group-aria-expanded:rotate-180" />
                          {EXPLAIN[lang].families.other}
                          <span className="font-normal text-muted">· {group.rows.length}</span>
                        </button>
                      </h3>
                    ) : (
                      <h3 className="font-medium print:hidden">
                        {EXPLAIN[lang].families[group.family]} <span className="font-normal text-muted">· {group.rows.length}</span>
                      </h3>
                    ))}
                  {!closed && (
                    // dense: the open card takes a full row under its box, and the boxes after it stay in place
                    <ul className="mt-2 grid grid-flow-row-dense gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 print:block">
                      {group.rows.map(({ row: r, title }) => (
                        <Fragment key={r.smiles}>
                          {/* one structure: its card is the result, and a box to open it would only repeat it */}
                          <li className={rows.length === 1 ? "hidden" : "print:hidden"}>
                            <button
                              type="button"
                              aria-expanded={r.smiles === open}
                              onClick={() => setOpen(r.smiles === open ? null : r.smiles)}
                              className="group flex h-full w-full cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left transition-ui hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-[0_8px_24px_rgb(22_25_29/0.08)] active:translate-y-0 aria-expanded:border-action aria-expanded:ring-1 aria-expanded:ring-action sm:flex-col sm:items-stretch sm:gap-2"
                            >
                              <span className="drawing block w-24 shrink-0 sm:w-full" aria-hidden="true" dangerouslySetInnerHTML={{ __html: r.thumb }} />
                              <span className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none sm:px-1 sm:pb-1">
                                <span className="min-w-0 flex-1 leading-snug font-medium wrap-anywhere">
                                  {r.name ? title : <code className="font-mono text-[15px]">{title}</code>}
                                  {!r.name && <span className="block text-sm font-normal text-muted">{t.notNamed}</span>}
                                </span>
                                <Chevron className="text-muted group-aria-expanded:rotate-180" />
                              </span>
                            </button>
                          </li>
                          {r.smiles === open && rdkit && (
                            <li className="col-span-full">
                              <Detail
                                rdkit={rdkit}
                                row={r}
                                lang={lang}
                                style={style}
                                tryFirst={tryFirst}
                                onTryFirst={(on) => {
                                  setTryFirst(on);
                                  save("tryFirst", on ? "on" : "off");
                                }}
                                fromName={result.read?.kind === "name" || result.read?.kind === "common"}
                              />
                            </li>
                          )}
                        </Fragment>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-line print:hidden">
        <div className={`${WRAP} flex flex-wrap justify-between gap-x-8 gap-y-2 py-6 text-sm text-muted`}>
          <p>
            {t.privacy}{" "}
            <a className="underline underline-offset-2 hover:text-ink" href="#privacy">
              {t.privacyLink}
            </a>
          </p>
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

const Brand = ({ lang }: { lang: Lang }) => (
  <p className="flex items-center gap-2.5 text-lg font-medium tracking-tight">
    {/* methylbenzene: the ring is the main chain (blue), the methyl group the side group (orange) */}
    <svg className="size-6" viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="stroke-action" d="M10 6l6.06 3.5v7L10 20l-6.06-3.5v-7z" />
      <path className="stroke-side" d="M16.06 9.5l4.3-2.5" />
    </svg>
    {TEXT[lang].brand}
  </p>
);

/** The privacy notice (§4.10) and the licences of the software the app uses */
function Privacy({ lang, languages }: { lang: Lang; languages: ReactNode }) {
  const t = TEXT[lang];
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-line bg-surface">
        <div className={`${WRAP} flex min-h-16 items-center justify-between gap-6 py-2.5`}>
          <Brand lang={lang} />
          <div className="flex flex-wrap items-center gap-2">
            <a href="#" className={BUTTON}>
              {t.back}
            </a>
            {languages}
          </div>
        </div>
      </header>
      <main className={`${WRAP} flex-1 pt-10 pb-16`}>
        <h1 className="text-4xl font-medium tracking-[-0.03em]">{t.privacyPage.title}</h1>
        {t.privacyPage.sections.map(([heading, text]) => (
          <section key={heading} className="mt-8 max-w-[70ch]">
            <h2 className="text-xl font-medium">{heading}</h2>
            <p className="mt-2">{text}</p>
          </section>
        ))}
        <p className="mt-4">
          <a className="text-action underline underline-offset-2" href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
            {t.privacyPage.host}
          </a>
        </p>
      </main>
    </div>
  );
}
