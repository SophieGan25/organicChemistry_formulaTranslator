// Every UI text in English and German (§4.8). Compound names are not here: they are rendered per
// language from the structured name (chem/names/render.ts).
// shortcut: a plain typed dictionary, no library; move to react-i18next (§7.2) when the explanation texts arrive
import type { ReactNode } from "react";
import type { Lang } from "./chem/names/tables";

/** What the status line reports. Kept as data, so the line follows the language switch. */
export interface Status {
  kind: "working" | "found" | "more" | "none" | "impossible" | "tooLarge" | "unreadable" | "error";
  /** the formula; for "unreadable" the text typed; for "error" the error message */
  text: string;
  /** the number of structures shown */
  n: number;
}

const en = {
  title: "Formula Translator: every structure behind a molecular formula",
  skip: "Skip to content",
  brand: "Formula Translator",
  language: "Language",
  nameStyle: "Name style",
  styles: { current: "but-2-ene", older: "2-butene" },
  heading: "The formula translator for chemistry class",
  lead: (example: ReactNode): ReactNode => (
    <>
      Type a molecular formula such as {example}. You see every possible structure, drawn and named by the IUPAC rules, up to 50 per formula.
    </>
  ),
  formula: "Molecular formula",
  convert: "Convert",
  examples: "Try",
  structures: "Possible structures",
  /** `F`: the formula, set with subscripts */
  status: (s: Status, F: ReactNode): ReactNode => {
    const structures = `structure${s.n === 1 ? "" : "s"}`;
    switch (s.kind) {
      case "working":
        return <>Working on {F} …</>;
      case "found":
        return (
          <>
            {F} has {s.n} possible {structures}.
          </>
        );
      case "more":
        if (s.n === 0) return <>{F} has too many possible structures to list.</>;
        return (
          <>
            {F} has more than {s.n} possible {structures}. Here {s.n === 1 ? "is the first" : `are the first ${s.n}`}.
          </>
        );
      case "none":
        return <>No structure is possible for {F}.</>;
      case "impossible":
        return <>No structure is possible for {F}: the number of hydrogen atoms does not fit.</>;
      case "tooLarge":
        return <>{F} is too large. Structures can be listed for up to 63 atoms other than hydrogen.</>;
      case "unreadable":
        return <>We could not read “{s.text}” as a molecular formula.</>;
      case "error":
        return <>Something went wrong: {s.text}</>;
    }
  },
  notNamed: "not named yet",
  notNamedHeading: "Not named yet",
  noSteps: "Step-by-step naming isn’t available for this compound class yet.",
  mainChain: "main chain",
  mainRing: "main ring",
  sideGroup: "side group",
  // §4.4: E and Z never appear without their meaning
  ez: {
    E: "E = entgegen (opposite): the higher-priority groups are on opposite sides of the double bond.",
    Z: "Z = zusammen (together): the higher-priority groups are on the same side of the double bond.",
  },
  alsoWritten: "also written",
  otherLanguage: "German name",
  skeletal: "Skeletal formula",
  displayed: "Displayed formula",
  condensed: "Condensed structural formula",
  noCondensed: "A ring cannot be written on one line.",
  privacy: "Runs in your browser. Nothing you type is sent to a server.",
  credits: (surge: ReactNode, rdkit: ReactNode): ReactNode => (
    <>
      Structures by {surge}, drawings by {rdkit}.
    </>
  ),
};

const de: typeof en = {
  title: "Formelübersetzer: jede Struktur hinter einer Summenformel",
  skip: "Zum Inhalt springen",
  brand: "Formelübersetzer",
  language: "Sprache",
  nameStyle: "Schreibweise der Namen",
  styles: { current: "But-2-en", older: "2-Buten" },
  heading: "Der Formelübersetzer für den Chemieunterricht",
  lead: (example) => (
    <>
      Gib eine Summenformel ein, zum Beispiel {example}. Du siehst jede mögliche Struktur, gezeichnet und nach den IUPAC-Regeln benannt, bis zu
      50 pro Formel.
    </>
  ),
  formula: "Summenformel",
  convert: "Umwandeln",
  examples: "Beispiele",
  structures: "Mögliche Strukturen",
  status: (s, F) => {
    const structures = s.n === 1 ? "mögliche Struktur" : "mögliche Strukturen";
    switch (s.kind) {
      case "working":
        return <>{F} wird berechnet …</>;
      case "found":
        return (
          <>
            {F} hat {s.n} {structures}.
          </>
        );
      case "more":
        if (s.n === 0) return <>{F} hat zu viele mögliche Strukturen, um sie aufzulisten.</>;
        return (
          <>
            {F} hat mehr als {s.n} {structures}. Hier {s.n === 1 ? "ist die erste" : `sind die ersten ${s.n}`}.
          </>
        );
      case "none":
        return <>Für {F} ist keine Struktur möglich.</>;
      case "impossible":
        return <>Für {F} ist keine Struktur möglich: Die Anzahl der Wasserstoffatome passt nicht.</>;
      case "tooLarge":
        return <>{F} ist zu groß. Strukturen können für bis zu 63 Atome außer Wasserstoff aufgelistet werden.</>;
      case "unreadable":
        return <>„{s.text}“ konnte nicht als Summenformel gelesen werden.</>;
      case "error":
        return <>Etwas ist schiefgegangen: {s.text}</>;
    }
  },
  notNamed: "noch nicht benannt",
  notNamedHeading: "Noch nicht benannt",
  noSteps: "Für diese Stoffklasse gibt es noch keine schrittweise Benennung.",
  mainChain: "Hauptkette",
  mainRing: "Hauptring",
  sideGroup: "Seitengruppe",
  ez: {
    E: "E = entgegen: Die Gruppen mit der höheren Priorität liegen auf entgegengesetzten Seiten der Doppelbindung.",
    Z: "Z = zusammen: Die Gruppen mit der höheren Priorität liegen auf derselben Seite der Doppelbindung.",
  },
  alsoWritten: "auch geschrieben",
  otherLanguage: "Englischer Name",
  skeletal: "Skelettformel",
  displayed: "Strukturformel",
  condensed: "Halbstrukturformel",
  noCondensed: "Ein Ring lässt sich nicht in einer Zeile schreiben.",
  privacy: "Läuft in deinem Browser. Nichts, was du eingibst, wird an einen Server gesendet.",
  credits: (surge, rdkit) => (
    <>
      Strukturen von {surge}, Zeichnungen von {rdkit}.
    </>
  ),
};

export const TEXT: Record<Lang, typeof en> = { en, de };
