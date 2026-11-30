// The Structure Builder (§4.2.1): the user selects, and never draws. A choice that would give a carbon atom
// more than 4 bonds is shown as not available before it is made, with the reason next to it. Such a choice
// keeps the focus, so keyboard and screen-reader users get the reason too.
import { useId, useMemo, useState, type ReactNode } from "react";
import type { MainModule as RDKitModule } from "@rdkit/rdkit";
import {
  bondBlocked,
  bondEnds,
  designSmiles,
  GROUPS,
  groupBlocked,
  growBlocked,
  LIMITS,
  newDesign,
  resize,
  type Blocked,
  type Design,
  type GroupId,
  type Order,
  type ParentKind,
} from "../chem/builder";
import { structureSvg } from "../chem/draw";
import { graphFromSmiles } from "../chem/graph";
import { withEZForms } from "../chem/isomers/ez";
import { renderName, type NameStyle } from "../chem/names/render";
import type { Lang } from "../chem/names/tables";
import { nameStructure } from "../chem/naming/namer";
import { TEXT } from "../text";
import { BUTTON, CHIP, Name, PRIMARY, Switch } from "./ui";

interface Props {
  rdkit: RDKitModule;
  lang: Lang;
  style: NameStyle;
  onShow: (smiles: string) => void;
  onClose: () => void;
}

export function Builder({ rdkit, lang, style, onShow, onClose }: Props) {
  const t = TEXT[lang].builder;
  const id = useId();
  const [design, setDesign] = useState<Design>(() => newDesign("chain"));
  const [form, setForm] = useState(0);
  const [displayed, setDisplayed] = useState(false);
  /** the carbon to mark in the preview: a choice that is not available has the focus or the pointer */
  const [hint, setHint] = useState<number | null>(null);

  const built = useMemo(() => {
    const { smiles, atoms } = designSmiles(design);
    const forms = withEZForms(rdkit, smiles, 8).map((s) => {
      const g = graphFromSmiles(rdkit, s);
      const named = g && nameStructure(g);
      return { smiles: s, name: named?.ok ? named.name : null };
    });
    return { smiles, atoms, forms };
  }, [rdkit, design]);
  const chosen = useMemo(() => built.forms[Math.min(form, built.forms.length - 1)] ?? { smiles: built.smiles, name: null }, [built, form]);
  const preview = useMemo(
    () =>
      hint === null
        ? structureSvg(rdkit, chosen.smiles, chosen.name && renderName(chosen.name, "en"), 420, 280, { displayed })
        : // §4.7: warnings are orange. The atoms of the design are numbered as in its own SMILES.
          structureSvg(rdkit, built.smiles, [{ text: "", role: "substituent", atoms: [built.atoms[hint - 1]] }], 420, 280, { displayed, focus: [built.atoms[hint - 1]] }),
    [rdkit, chosen, built, hint, displayed],
  );

  const change = (next: Design) => {
    setDesign(next);
    setForm(0);
  };
  const groupLabel = (g: GroupId) => GROUPS.find((x) => x.id === g)![lang];
  /** "A carbon atom can form only 4 bonds. C2 would have 5 bonds with this choice. C2 already has: …" */
  const reason = (b: Blocked) => {
    const bonds = design.orders.flatMap((order, k) => (bondEnds(design, k).includes(b.carbon) ? [`${t.bondNames[order - 1]} C${bondEnds(design, k).join("–C")}`] : []));
    const ring = design.kind === "benzene" ? [t.kinds.benzene] : [];
    const groups = design.groups.filter((g) => g.at === b.carbon).map((g) => t.groupWord(groupLabel(g.id).split(" ")[0]));
    return `${t.reason(b.carbon, b.bonds)} ${t.has(b.carbon, [...ring, ...bonds, ...groups].join(", "))}`;
  };
  const carbons = Array.from({ length: design.n }, (_, i) => i + 1);
  const [min, max] = LIMITS[design.kind];
  const grow = design.n >= max ? null : growBlocked(design);
  const room = carbons.find((c) => !groupBlocked(design, c));

  /** One choice. `blocked`: it is shown, it takes the focus, and it does nothing. */
  const choice = (key: string | number, label: ReactNode, pressed: boolean, blocked: Blocked | null, pick: () => void, describedBy: string, title?: string) => (
    <button
      key={key}
      type="button"
      aria-pressed={pressed}
      aria-disabled={!!blocked}
      aria-describedby={blocked ? describedBy : undefined}
      aria-label={title}
      onClick={() => !blocked && pick()}
      onFocus={() => setHint(blocked?.carbon ?? null)}
      onBlur={() => setHint(null)}
      onMouseEnter={() => setHint(blocked?.carbon ?? null)}
      onMouseLeave={() => setHint(null)}
      className={CHIP}
    >
      {label}
    </button>
  );
  const note = (noteId: string, text: string) => (
    <p id={noteId} className="mt-1.5 text-sm text-side-ink">
      {text}
    </p>
  );

  return (
    <section aria-labelledby={`${id}-h`} className="mt-6 animate-fade rounded-2xl border border-line bg-surface p-5 sm:p-6 print:hidden">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={`${id}-h`} className="text-2xl font-medium tracking-tight">
            {t.heading}
          </h2>
          <p className="mt-1 max-w-[62ch] text-muted">{t.lead}</p>
        </div>
        <button type="button" onClick={onClose} className={BUTTON}>
          {t.close}
        </button>
      </div>

      <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="space-y-6">
          <fieldset>
            <legend className="font-medium">1. {t.parent}</legend>
            <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Switch label={t.parent} value={design.kind} options={(["chain", "ring", "benzene"] as ParentKind[]).map((k) => [k, t.kinds[k]])} onChange={(kind) => change(newDesign(kind))} />
              {design.kind !== "benzene" && (
                <div role="group" aria-label={t.length} className="flex items-center gap-2">
                  <span className="text-sm text-muted">{t.length}</span>
                  <button type="button" aria-label={t.fewer} disabled={design.n <= min} onClick={() => change(resize(design, design.n - 1))} className={`${CHIP} disabled:cursor-not-allowed disabled:opacity-40`}>
                    −
                  </button>
                  <output className="w-8 text-center text-lg font-medium tabular-nums" aria-live="polite">
                    {design.n}
                  </output>
                  {design.n >= max ? (
                    <button type="button" aria-label={t.more} disabled className={`${CHIP} disabled:cursor-not-allowed disabled:opacity-40`}>
                      +
                    </button>
                  ) : (
                    choice("more", "+", false, grow, () => change(resize(design, design.n + 1)), `${id}-grow`, t.more)
                  )}
                </div>
              )}
            </div>
            {grow && note(`${id}-grow`, reason(grow))}
          </fieldset>

          {design.orders.length > 0 && (
            <fieldset>
              <legend className="font-medium">2. {t.bonds}</legend>
              <ul className="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                {design.orders.map((order, k) => {
                  const blocked = ([1, 2, 3] as Order[]).map((o) => (o === order ? null : bondBlocked(design, k, o)));
                  const first = blocked.find((b) => b);
                  const [a, b] = bondEnds(design, k);
                  return (
                    <li key={k}>
                      <div role="group" aria-label={`C${a}–C${b}`} className="flex flex-wrap items-center gap-1.5">
                        <span className="w-16 shrink-0 text-sm tabular-nums">
                          C{a}–C{b}
                        </span>
                        {([1, 2, 3] as Order[]).map((o) =>
                          choice(o, t.orders[o - 1], o === order, blocked[o - 1], () => change({ ...design, orders: design.orders.map((x, i) => (i === k ? o : x)) }), `${id}-bond-${k}`),
                        )}
                      </div>
                      {first &&
                        note(
                          `${id}-bond-${k}`,
                          `${t.notPossible(
                            blocked
                              .flatMap((x, i) => (x ? [t.orders[i]] : []))
                              .join(", "),
                          )} ${reason(first)}`,
                        )}
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}

          <fieldset>
            <legend className="font-medium">
              {design.orders.length > 0 ? 3 : 2}. {t.groups}
            </legend>
            <ul className="mt-2 space-y-3">
              {design.groups.map((g, i) => {
                const blocked = carbons.map((c) => groupBlocked(design, c, i));
                const first = blocked.find((b) => b);
                const set = (next: Partial<Design["groups"][number]>) => change({ ...design, groups: design.groups.map((x, k) => (k === i ? { ...x, ...next } : x)) });
                return (
                  <li key={i} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="sr-only" htmlFor={`${id}-group-${i}`}>
                        {t.group} {i + 1}
                      </label>
                      <select
                        id={`${id}-group-${i}`}
                        value={g.id}
                        onChange={(e) => set({ id: e.target.value as GroupId })}
                        className="h-10 cursor-pointer rounded-lg border border-ink/55 bg-surface px-2 pointer-fine:h-8"
                      >
                        {GROUPS.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x[lang]}
                          </option>
                        ))}
                      </select>
                      <span className="text-sm text-muted">{t.on}</span>
                      <div role="group" aria-label={`${t.group} ${i + 1}: ${t.on}`} className="flex flex-wrap gap-1.5">
                        {carbons.map((c) => choice(c, `C${c}`, g.at === c, blocked[c - 1], () => set({ at: c }), `${id}-group-${i}-note`))}
                      </div>
                      <button type="button" onClick={() => change({ ...design, groups: design.groups.filter((_, k) => k !== i) })} className="ml-auto h-10 cursor-pointer px-2 text-sm text-action underline underline-offset-2 pointer-fine:h-8">
                        {t.remove}
                      </button>
                    </div>
                    {first &&
                      note(
                        `${id}-group-${i}-note`,
                        `${t.full(
                          blocked
                            .flatMap((x) => (x ? [`C${x.carbon}`] : []))
                            .join(", "),
                        )} ${reason(first)}`,
                      )}
                  </li>
                );
              })}
            </ul>
            <div className="mt-3">
              {choice("add", t.add, false, room ? null : { carbon: 1, bonds: 5 }, () => room && change({ ...design, groups: [...design.groups, { id: "methyl", at: room }] }), `${id}-add`)}
              {!room && note(`${id}-add`, t.allFull)}
            </div>
          </fieldset>

          {built.forms.length > 1 && (
            <fieldset>
              <legend className="font-medium">
                {design.orders.length > 0 ? 4 : 3}. {t.form}
              </legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {built.forms.map((f, i) => {
                  const stereo = f.name?.stereo ?? [];
                  const label = stereo.length === 1 ? t.forms[stereo[0].ez] : stereo.length ? `(${stereo.map((s) => `${s.locant}${s.ez}`).join(",")})` : String(i + 1);
                  return choice(i, label, i === Math.min(form, built.forms.length - 1), null, () => setForm(i), "");
                })}
              </div>
            </fieldset>
          )}
        </div>

        <div className="self-start lg:sticky lg:top-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-medium">{t.preview}</h3>
            <Switch
              label={t.preview}
              value={displayed ? "displayed" : "skeletal"}
              options={[
                ["skeletal", TEXT[lang].skeletal],
                ["displayed", TEXT[lang].displayed],
              ]}
              onChange={(v) => setDisplayed(v === "displayed")}
            />
          </div>
          <div className="drawing mt-2 rounded-xl border border-line p-2" role="img" aria-label={`${t.preview}: ${chosen.smiles}`} dangerouslySetInnerHTML={{ __html: preview }} />
          <p className="mt-2 min-h-7 text-lg wrap-anywhere" aria-live="polite">
            {chosen.name ? <Name segments={renderName(chosen.name, lang, style)} /> : <span className="text-muted">{TEXT[lang].notNamed}</span>}
          </p>
          <button type="button" onClick={() => onShow(chosen.smiles)} className={`${PRIMARY} mt-3 w-full`}>
            {t.show}
          </button>
        </div>
      </div>
    </section>
  );
}
