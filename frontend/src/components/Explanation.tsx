// The Explanation panel (§4.5): one tab per output format. Steps appear one at a time, each with a
// general rule and an example part. "Try it first" asks a question before the example part is shown.
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import { structureSvg } from "../chem/draw";
import { explain, fromNameSteps, TABS, type ExplainStep, type Subject, type Tab } from "../chem/explain/explain";
import { EXPLAIN } from "../chem/explain/texts";
import { renderName, type NameStyle, type Segment } from "../chem/names/render";
import type { Lang } from "../chem/names/tables";
import { TEXT } from "../text";
import { BUTTON, CHIP } from "./ui";

interface Props {
  rdkit: RDKitModule;
  smiles: string;
  subject: Subject;
  lang: Lang;
  style: NameStyle;
  tryFirst: boolean;
  onTryFirst: (on: boolean) => void;
  /** the user typed a name: the way from the name to the structure is explained first */
  fromName: boolean;
  /** every tab with every step, for the print layout (§4.9) */
  printing: boolean;
}

/** A structure without a name has no parts to colour: its marks are all in the main-chain colour. */
const PLAIN: Segment[] = [{ text: "", role: "parent", atoms: [] }];

const StepText = ({ step, lang, example = true }: { step: ExplainStep; lang: Lang; example?: boolean }) => {
  const t = TEXT[lang].explain;
  return (
    <>
      <p>
        <span className="font-medium">{t.rule}:</span> {step.rule}
      </p>
      {example && (
        <p className="mt-2">
          <span className="font-medium">{t.example}:</span> {step.example}
        </p>
      )}
    </>
  );
};

export function Explanation({ rdkit, smiles, subject, lang, style, tryFirst, onTryFirst, fromName, printing }: Props) {
  const t = TEXT[lang].explain;
  const tabNames = EXPLAIN[lang].tabs;
  const id = useId();
  const [tab, setTab] = useState<Tab>(subject.name ? "name" : "molecular");
  const [shown, setShown] = useState(1);
  const [active, setActive] = useState(0);
  const [generalOnly, setGeneralOnly] = useState(false);
  /** step → the choice picked; -1: the user asked for the answer */
  const [answers, setAnswers] = useState<Record<string, number>>({});

  // each tab's steps are made only when the tab is opened
  const steps = useMemo(() => explain(tab, subject, lang, style), [tab, subject, lang, style]);
  const nameWay = useMemo(() => (fromName ? fromNameSteps(subject, lang, style) : []), [fromName, subject, lang, style]);
  const step = steps[Math.min(active, steps.length - 1)] as ExplainStep | undefined;
  const marks = useMemo(() => (subject.name ? renderName(subject.name, "en") : PLAIN), [subject.name]);
  const drawing = useMemo(
    () =>
      structureSvg(rdkit, smiles, marks, 380, 260, {
        displayed: tab === "molecular" || tab === "displayed",
        focus: step?.atoms ?? [],
        // naphthalene: the shared atoms 4a and 8a come last and get no number
        locants: step?.locants && subject.name ? (subject.name.poly?.kind === "naphthalene" ? subject.name.atoms.slice(0, 8) : subject.name.atoms) : undefined,
      }),
    [rdkit, smiles, marks, tab, step, subject.name],
  );

  const open = (next: Tab) => {
    setTab(next);
    setShown(1);
    setActive(0);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    const next = TABS[(TABS.indexOf(tab) + move + TABS.length) % TABS.length];
    open(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };

  if (printing)
    return (
      <div>
        <h4 className="text-xl font-medium">{t.heading}</h4>
        {[...(nameWay.length ? [[EXPLAIN[lang].fromName.heading, nameWay] as const] : []), ...TABS.map((x) => [tabNames[x], explain(x, subject, lang, style)] as const)].map(
          ([title, list]) =>
            list.length > 0 && (
              <section key={title} className="mt-4 break-inside-avoid">
                <h5 className="font-medium">{title}</h5>
                <ol className="mt-1 list-decimal space-y-2 pl-6 text-sm">
                  {list.map((s) => (
                    <li key={s.id}>
                      <p className="font-medium">{s.title}</p>
                      <StepText step={s} lang={lang} />
                    </li>
                  ))}
                </ol>
              </section>
            ),
        )}
      </div>
    );

  return (
    <section aria-labelledby={`${id}-h`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 id={`${id}-h`} className="text-xl font-medium tracking-tight">
          {t.heading}
        </h4>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={generalOnly} onClick={() => setGeneralOnly(!generalOnly)} className={CHIP}>
            {t.generalOnly}
          </button>
          <button type="button" aria-pressed={tryFirst} onClick={() => onTryFirst(!tryFirst)} className={CHIP}>
            {t.tryFirst}
          </button>
        </div>
      </div>

      {nameWay.length > 0 && (
        <details className="mt-4 rounded-xl border border-line bg-ground px-4 py-3">
          <summary className="cursor-pointer font-medium">{EXPLAIN[lang].fromName.heading}</summary>
          <ol className="mt-3 list-decimal space-y-3 pl-6">
            {nameWay.map((s) => (
              <li key={s.id}>
                <p className="font-medium">{s.title}</p>
                <StepText step={s} lang={lang} example={!generalOnly} />
              </li>
            ))}
          </ol>
        </details>
      )}

      <div role="tablist" aria-label={t.tabs} onKeyDown={onKey} className="mt-4 flex flex-wrap gap-x-1 border-b border-line">
        {TABS.map((x) => (
          <button
            key={x}
            type="button"
            role="tab"
            id={`${id}-${x}`}
            aria-selected={x === tab}
            aria-controls={`${id}-panel`}
            tabIndex={x === tab ? 0 : -1}
            onClick={() => open(x)}
            className="-mb-px h-11 cursor-pointer border-b-2 border-transparent px-3 text-sm font-medium text-muted transition-ui hover:text-ink aria-selected:border-action aria-selected:text-ink pointer-fine:h-10"
          >
            {tabNames[x]}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {steps.length === 0 ? (
          <p>{TEXT[lang].noSteps}</p>
        ) : (
          <div>
            <ol aria-live="polite" className="space-y-3">
              {steps.slice(0, shown).map((s, i) => {
                const key = `${tab}:${s.id}`;
                const picked = answers[key];
                const asking = tryFirst && !generalOnly && s.question && picked === undefined;
                return (
                  <li key={s.id} aria-current={i === active ? "step" : undefined} className="rounded-xl border border-line bg-surface aria-[current]:border-action aria-[current]:ring-1 aria-[current]:ring-action">
                    <button type="button" onClick={() => setActive(i)} className="flex w-full cursor-pointer items-baseline gap-3 px-4 pt-3 text-left">
                      <span className="flex size-7 shrink-0 items-center justify-center self-center rounded-full bg-ink/8 text-sm font-medium" aria-hidden="true">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 text-lg leading-snug font-medium [overflow-wrap:anywhere]">{s.title}</span>
                      {s.ref && (
                        <span className="shrink-0 text-xs text-muted">
                          {t.iupac} {s.ref}
                        </span>
                      )}
                    </button>
                    <div className="px-4 pt-2 pb-4 sm:pl-14">
                      <StepText step={s} lang={lang} example={!generalOnly && !asking} />
                      {asking && s.question && (
                        <fieldset className="mt-3 rounded-lg bg-ground p-3">
                          <legend className="float-left mb-2 w-full font-medium">{s.question.text}</legend>
                          <div className="flex flex-wrap gap-2">
                            {s.question.choices.map((choice, k) => (
                              <button key={choice} type="button" onClick={() => setAnswers({ ...answers, [key]: k })} className={`${BUTTON} bg-surface`}>
                                {choice}
                              </button>
                            ))}
                            <button type="button" onClick={() => setAnswers({ ...answers, [key]: -1 })} className="h-11 cursor-pointer px-2 text-sm text-action underline underline-offset-2 pointer-fine:h-10">
                              {t.showAnswer}
                            </button>
                          </div>
                        </fieldset>
                      )}
                      {/* §4.7: right and wrong are an icon and a word, in blue and orange, never green and red */}
                      {tryFirst && s.question && picked !== undefined && picked >= 0 && (
                        <p role="status" className={`mt-2 flex items-center gap-2 font-medium ${picked === s.question.answer ? "text-action" : "text-side-ink"}`}>
                          <svg className="size-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d={picked === s.question.answer ? "M4.5 10.5l3.5 3.5 7.5-8" : "M5.5 5.5l9 9m0-9l-9 9"} />
                          </svg>
                          {picked === s.question.answer ? t.right : `${t.wrong}. ${t.answerIs}: ${s.question.choices[s.question.answer]}`}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {shown < steps.length && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setActive(shown);
                      setShown(shown + 1);
                    }}
                    className={BUTTON}
                  >
                    {t.next}
                  </button>
                  <button type="button" onClick={() => setShown(steps.length)} className={BUTTON}>
                    {t.all}
                  </button>
                </>
              )}
              <span className="text-sm text-muted">{t.step(Math.min(shown, steps.length), steps.length)}</span>
            </div>
          </div>
        )}
        {steps.length > 0 && (
          <figure className="self-start lg:sticky lg:top-4">
            <div className="drawing rounded-xl border border-line bg-surface p-2" role="img" aria-label={t.drawing} dangerouslySetInnerHTML={{ __html: drawing }} />
            <figcaption className="mt-1 text-sm text-muted">{t.drawing}</figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
