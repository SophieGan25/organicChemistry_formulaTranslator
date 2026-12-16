// The result card of one structure (§4.3): name, every formula, both drawings, the analysis,
// the Explanation panel and the three export buttons. It is made only for the row that is open (§4.4).
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { groupFormula, type Analysis } from "../chem/analysis/analyse";
import { condensedFormula } from "../chem/condensed";
import { structureSvg } from "../chem/draw";
import type { Subject } from "../chem/explain/explain";
import { EXPLAIN } from "../chem/explain/texts";
import { cardSvg, fileName, save, svgToPng } from "../chem/export/export";
import { subscript } from "../chem/formulaText";
import type { Graph } from "../chem/graph";
import { kekuleForms } from "../chem/resonance";
import { locantText, nameText, parentStem, prefixName, renderName, type NameStyle } from "../chem/names/render";
import type { Lang, SimplePrefix } from "../chem/names/tables";
import type { NameNode, Step } from "../chem/naming/namer";
import { TEXT } from "../text";
import { Explanation } from "./Explanation";
import { BUTTON, Chevron, Formula, Name, PARENT, SIDE } from "./ui";

export interface Row {
  smiles: string;
  g: Graph;
  /** null when the namer does not cover this structure yet (§6, "Later") */
  name: NameNode | null;
  steps: Step[];
  analysis: Analysis;
  thumb: string;
}

interface Props {
  rdkit: RDKitModule;
  row: Row;
  lang: Lang;
  style: NameStyle;
  tryFirst: boolean;
  onTryFirst: (on: boolean) => void;
  fromName: boolean;
}

const SIMPLE_FORMULA: Record<SimplePrefix, string> = { fluoro: "–F", chloro: "–Cl", bromo: "–Br", iodo: "–I", nitro: "–NO2", hydroxy: "–OH", oxo: "=O", amino: "–NH2", cyano: "–CN" };
const SIZE: [number, number] = [440, 300];

export function Detail({ rdkit, row, lang, style, tryFirst, onTryFirst, fromName }: Props) {
  const t = TEXT[lang];
  const { name, smiles, g, analysis } = row;
  const [printing, setPrinting] = useState(false);
  const drawn = useMemo(() => {
    const marks = name && renderName(name, "en"); // the atoms of each name part are the same in every language
    const forms = kekuleForms(g);
    return {
      skeletal: structureSvg(rdkit, smiles, marks, ...SIZE),
      displayed: structureSvg(rdkit, smiles, marks, ...SIZE, { displayed: true }),
      condensed: condensedFormula(g, name),
      forms: forms.length,
      resonance: forms.length < 2 ? null : (["skeletal", "displayed"] as const).map((kind) => ({ kind, svgs: forms.slice(0, 2).map((bonds) => structureSvg(rdkit, smiles, marks, ...SIZE, { displayed: kind === "displayed", bonds })) })),
    };
  }, [rdkit, smiles, g, name]);
  const subject = useMemo<Subject>(() => ({ g, name, steps: row.steps, analysis, condensed: drawn.condensed }), [g, name, row.steps, analysis, drawn.condensed]);
  const shown = name && renderName(name, lang, style);
  const title = shown ? nameText(shown) : smiles;
  const other = name && nameText(renderName(name, lang, style === "current" ? "older" : "current"));
  const letters = [...new Set(name?.stereo.map((s) => s.ez))].sort();

  // the print layout holds every tab of the explanation; it is made when the print dialog opens
  useEffect(() => {
    const done = () => setPrinting(false);
    const start = () => flushSync(() => setPrinting(true));
    window.addEventListener("beforeprint", start);
    window.addEventListener("afterprint", done);
    return () => {
      window.removeEventListener("beforeprint", start);
      window.removeEventListener("afterprint", done);
    };
  }, []);

  /** the result as one picture: drawing, name, formulas and legend, in the language on screen (§4.9) */
  const picture = () =>
    cardSvg({
      drawing: drawn.skeletal,
      drawingSize: SIZE,
      title: shown ?? smiles,
      lines: [
        [t.molecular, subscript(analysis.formula)],
        [t.condensed, drawn.condensed ? (name ? drawn.condensed.map((p) => ({ ...p, text: subscript(p.text) })) : subscript(drawn.condensed.map((p) => p.text).join(""))) : t.noCondensed],
        ...(other && other !== title ? [[t.alsoWritten, other] as [string, string]] : []),
      ],
      notes: [...letters.map((letter) => t.ez[letter]), ...(shown ? [t.export.legend] : [])],
    });
  const download = async (kind: "svg" | "png") => {
    const svg = picture();
    save(kind === "svg" ? new Blob([svg], { type: "image/svg+xml" }) : await svgToPng(svg), fileName(title, kind));
  };

  return (
    <div className="animate-fade rounded-2xl border border-line bg-surface p-5 sm:p-6 print:border-0 print:p-0" data-testid="detail">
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
          {letters.map((letter) => (
            <p key={letter} className="mt-3">
              {t.ez[letter]}
            </p>
          ))}
          <dl className="mt-4">
            <Fact label={t.molecular}>
              <span className="text-xl">
                <Formula f={analysis.formula} />
              </span>
            </Fact>
            <Fact label={t.condensed}>
              {drawn.condensed ? (
                <span className="text-xl">{name ? <Name segments={drawn.condensed} formula /> : <Formula f={drawn.condensed.map((p) => p.text).join("")} />}</span>
              ) : (
                t.noCondensed
              )}
            </Fact>
            {name && <Fact label={t.otherLanguage}>{nameText(renderName(name, lang === "en" ? "de" : "en", style))}</Fact>}
            <Fact label="SMILES">
              <code className="font-mono text-[15px]">{smiles}</code>
            </Fact>
          </dl>
          <div role="group" aria-label={t.export.label} className="mt-4 flex flex-wrap gap-2 print:hidden">
            <button type="button" className={BUTTON} onClick={() => void download("png")}>
              {t.export.png}
            </button>
            <button type="button" className={BUTTON} onClick={() => void download("svg")}>
              {t.export.svg}
            </button>
            <button type="button" className={BUTTON} onClick={() => window.print()}>
              {t.export.print}
            </button>
          </div>
        </div>
        {(["skeletal", "displayed"] as const).map((kind) => (
          <figure key={kind} className="break-inside-avoid">
            <figcaption className="text-sm text-muted">{t[kind]}</figcaption>
            {/* the text alternative of a drawing is the name and the formula (WCAG, §5) */}
            <div className="drawing mt-1" role="img" aria-label={`${t[kind]}: ${title}, ${analysis.formula}`} dangerouslySetInnerHTML={{ __html: drawn[kind] }} />
          </figure>
        ))}
      </div>

      {drawn.resonance && (
        <section className="mt-6 border-t border-line pt-4" data-testid="resonance">
          <h4 className="text-xl font-medium tracking-tight">{t.resonance.heading}</h4>
          <p className="mt-1 max-w-[70ch]">{t.resonance.note(drawn.forms)}</p>
          <div className="mt-3 grid gap-x-8 gap-y-6 lg:grid-cols-2">
            {drawn.resonance.map(({ kind, svgs }) => (
              <figure key={kind} className="break-inside-avoid">
                <figcaption className="text-sm text-muted">{t[kind]}</figcaption>
                <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                  {svgs.map((svg, i) => (
                    <Fragment key={i}>
                      {i > 0 && (
                        <span className="text-2xl" aria-hidden="true">
                          ↔
                        </span>
                      )}
                      <div className="drawing" role="img" aria-label={`${t[kind]}, ${t.resonance.form(i + 1)}: ${title}`} dangerouslySetInnerHTML={{ __html: svg }} />
                    </Fragment>
                  ))}
                </div>
              </figure>
            ))}
          </div>
        </section>
      )}

      <AnalysisCard row={row} lang={lang} style={style} />
      <div className="mt-6 border-t border-line pt-6">
        <Explanation rdkit={rdkit} smiles={smiles} subject={subject} lang={lang} style={style} tryFirst={tryFirst} onTryFirst={onTryFirst} fromName={fromName} printing={printing} />
      </div>
    </div>
  );
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-line py-2.5">
    <dt className="shrink-0 text-sm text-muted">{label}</dt>
    <dd className="ml-auto min-w-0 text-right wrap-anywhere">{children}</dd>
  </div>
);

/** Hydrocarbon Analysis (§4.6): closed until the user opens it, always open in print */
function AnalysisCard({ row, lang, style }: { row: Row; lang: Lang; style: NameStyle }) {
  const t = TEXT[lang].analysis;
  const words = EXPLAIN[lang];
  const [open, setOpen] = useState(false);
  const { analysis: a, name, g } = row;
  const type = words.types[a.skeleton];
  const groups = useMemo(() => {
    const kinds = new Map<string, { formula: string; locants: number[] }>();
    for (const p of name?.prefixes ?? []) {
      const label = prefixName(p, lang, style).replace(/[a-z]/, (c) => (lang === "de" ? c.toUpperCase() : c));
      const kind = kinds.get(label) ?? { formula: p.simple ? SIMPLE_FORMULA[p.simple] : `${p.link === "ylidene" ? "=" : "–"}${groupFormula(g, p.atoms, p.amino?.map((x) => x.atoms))}`, locants: [] };
      kind.locants.push(p.locant);
      kinds.set(label, kind);
    }
    return [...kinds];
  }, [name, g, lang, style]);
  const rows: [string, ReactNode][] = [
    [t.type, a.classes.length ? t.derivative(a.classes.map((c) => words.classes[c]).join(", ")) : type],
    ...(a.classes.length ? [[t.skeleton, type] as [string, string]] : []),
    [t.saturation, `${a.dbe === 0 ? t.saturated : t.unsaturated} · ${t.dbe}: ${a.dbe}`],
    [t.bonds, t.inventory(a.doubleCC, a.tripleCC, a.aromaticRings)],
    [t.carbons, a.carbons],
    ...(name && !name.aromatic && !name.assembly ? [[t.parent(name.kind === "ring"), t.parentValue(name.atoms.length, parentStem(name, lang))] as [string, string]] : []),
    [
      t.general,
      a.general
        ? t.fits(
            <>
              C<sub>n</sub>H<sub>{a.general.slice(3).replace("-", "−")}</sub>
            </>,
            words.series[a.general],
          )
        : t.fitsNone,
    ],
  ];
  return (
    <section className="mt-6 border-t border-line pt-4">
      <h4>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="group flex h-11 w-full cursor-pointer items-center justify-between gap-3 text-left text-xl font-medium tracking-tight">
          {t.heading}
          <Chevron className="text-muted group-aria-expanded:rotate-180 print:hidden" />
        </button>
      </h4>
      <div className={open ? "animate-fade" : "hidden print:block"}>
        <dl className="mt-1 grid gap-x-8 md:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-6 border-t border-line py-2.5">
              <dt className="shrink-0 text-sm text-muted">{label}</dt>
              <dd className="text-right">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 max-w-[70ch]">
          <span className="font-medium">{t.why}:</span> {t.reason(a.doubleCC, a.tripleCC, a.rings, a.aromaticRings, type)}
        </p>
        {name && (
          <table className="mt-4 w-full max-w-xl text-left">
            <caption className="pb-1 text-left text-sm text-muted">{t.groups}</caption>
            <thead>
              <tr className="border-t border-line text-sm text-muted">
                {t.columns.map((column) => (
                  <th key={column} scope="col" className="py-2 pr-4 font-normal">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 && (
                <tr className="border-t border-line">
                  <td colSpan={4} className="py-2">
                    {t.noGroups}
                  </td>
                </tr>
              )}
              {groups.map(([label, group]) => (
                <tr key={label} className="border-t border-line">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {label}
                  </th>
                  <td className="py-2 pr-4">
                    <Formula f={group.formula} />
                  </td>
                  <td className="py-2 pr-4">{group.locants.map(locantText).join(", ")}</td>
                  <td className="py-2">×{group.locants.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
