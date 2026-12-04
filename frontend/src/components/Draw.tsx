// Draw a structure (skeletal or displayed formula) with the JSME editor, then translate it into every other format.
// JSME is served from the app's own files (copied from node_modules by vite.config.ts), so nothing loads from another server (§4.10).
import { useEffect, useId, useRef, useState } from "react";
import type { Lang } from "../chem/names/tables";
import { TEXT } from "../text";
import { BUTTON, PRIMARY } from "./ui";

interface JsmeApplet {
  smiles(): string;
  setSize(width: string, height: string): void;
  setCallBack(event: string, fn: () => void): void;
}
declare global {
  interface Window {
    JSApplet?: { JSME: new (id: string, width: string, height: string, options?: Record<string, string>) => JsmeApplet };
    jsmeOnLoad?: () => void;
  }
}

let loading: Promise<void> | undefined;
/** Loads the editor once; JSME calls window.jsmeOnLoad when it is ready. */
function loadJsme(): Promise<void> {
  loading ??= new Promise((ready, failed) => {
    window.jsmeOnLoad = () => ready();
    const script = document.createElement("script");
    script.src = `${import.meta.env.BASE_URL}jsme/jsme.nocache.js`;
    script.onerror = () => failed(new Error("the drawing editor could not be loaded"));
    document.head.append(script);
  });
  return loading;
}

export function Draw({ id: sectionId, lang, heading, lead, onShow, onClose }: { id?: string; lang: Lang; heading: string; lead: string; onShow: (smiles: string) => void; onClose: () => void }) {
  const t = TEXT[lang].draw;
  const id = useId().replace(/:/g, "");
  const box = useRef<HTMLDivElement>(null);
  const applet = useRef<JsmeApplet>(undefined);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    let gone = false;
    loadJsme().then(
      () => {
        if (gone || !box.current || applet.current) return;
        const width = `${Math.max(300, box.current.clientWidth)}px`;
        // star, query and reaction tools are not needed in class
        applet.current = new window.JSApplet!.JSME(`${id}-jsme`, width, "380px", { options: "noquery,noreaction,nosearchinchiKey,nostar,polarnitro" });
        applet.current.setCallBack("AfterStructureModified", () => setEmpty(!applet.current?.smiles()));
        setState("ready");
      },
      () => !gone && setState("failed"),
    );
    return () => {
      gone = true;
    };
  }, [id]);

  return (
    <section id={sectionId} aria-labelledby={`${id}-h`} className="mt-6 animate-fade rounded-2xl border border-line bg-surface p-5 sm:p-6 print:hidden">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={`${id}-h`} className="text-2xl font-medium tracking-tight">
            {heading}
          </h2>
          <p className="mt-1 max-w-[70ch] text-muted">{lead}</p>
        </div>
        <button type="button" onClick={onClose} className={BUTTON}>
          {TEXT[lang].builder.close}
        </button>
      </div>
      <div ref={box} className="mt-4 min-h-[380px] overflow-hidden rounded-xl border border-line">
        <div id={`${id}-jsme`} />
        {state === "loading" && <p className="p-4 text-muted">{t.loading}</p>}
        {state === "failed" && <p className="p-4 text-side-ink">{t.failed}</p>}
      </div>
      <button type="button" disabled={empty} onClick={() => applet.current && onShow(applet.current.smiles())} className={`${PRIMARY} mt-4 disabled:cursor-not-allowed disabled:opacity-50`}>
        {TEXT[lang].builder.show}
      </button>
    </section>
  );
}
