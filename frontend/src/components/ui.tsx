// Small pieces shared by the views: formulas with subscripts, coloured names, switches.
import type { ReactNode } from "react";
import { formulaParts } from "../chem/formulaText";
import type { Segment } from "../chem/names/render";

// §4.7: colour is never the only cue. The main chain is also bold, a side group also has a dashed underline.
export const PARENT = "font-bold text-action";
export const SIDE = "text-side-ink underline decoration-side decoration-dashed decoration-2 underline-offset-4";
/** A choice that can be on or off. 40 px high for fingers, 32 px with a mouse. */
export const CHIP =
  "inline-flex h-10 cursor-pointer items-center rounded-full border border-ink/40 px-3.5 text-sm font-medium transition-ui not-aria-pressed:hover:bg-ink/8 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:opacity-50 pointer-fine:h-8";
export const BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-ink/40 px-4 font-medium transition-ui hover:border-ink hover:bg-ink/5 active:scale-[.98] pointer-fine:h-10";
export const PRIMARY =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-action px-5 font-medium text-white transition-ui hover:-translate-y-px hover:bg-action-strong active:translate-y-px active:scale-[.985]";

/** C5H10 and CH3–CH2–OH with their counts as subscripts. Text that is no formula (a name with locants) is left alone by the caller. */
export const Formula = ({ f }: { f: string }) => <>{f.split(/(\d+)/).map((part, i) => (i % 2 ? <sub key={i}>{part}</sub> : part))}</>;

/** Running text with formulas in it: CH3 and C2H5OH get subscripts, locants and positions (C2=C3, 2-methyl) stay as they are. */
export const Prose = ({ children }: { children: string }) => <>{formulaParts(children).map((part, i) => (part.sub ? <sub key={i}>{part.text}</sub> : part.text))}</>;

/** A name coloured like its drawing. `formula`: the text is a formula, so its counts are subscripts. */
export const Name = ({ segments, formula = false }: { segments: Pick<Segment, "text" | "role">[]; formula?: boolean }) => (
  <>
    {segments.map((s, i) => (
      <span key={i} className={s.role === "parent" ? PARENT : SIDE}>
        {formula ? <Formula f={s.text} /> : s.text}
      </span>
    ))}
  </>
);

/** A row of choices of which one is chosen; the chosen one is filled */
export function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, ReactNode][]; onChange: (v: T) => void }) {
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

/** The small arrow of a box that opens and closes */
export const Chevron = ({ className = "" }: { className?: string }) => (
  <svg className={`size-5 shrink-0 transition-[rotate] duration-150 ${className}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 7.5l5 5 5-5" />
  </svg>
);
