// Every UI text in English and German (§4.8). Compound names are not here: they are rendered per
// language from the structured name (chem/names/render.ts). The explanation steps are in chem/explain/texts.ts.
// `de` has the type of `en`, so a text that is missing in German does not compile. A third language is one more object.
import type { ReactNode } from "react";
import type { Lang } from "./chem/names/tables";
import type { Change, Kind } from "./chem/parsers/input";

/** What the status line reports. Kept as data, so the line follows the language switch. */
export interface Status {
  kind: "working" | "found" | "more" | "none" | "impossible" | "tooLarge" | "unreadable" | "error" | "choose" | "outOfScope" | "read" | "built";
  /** the formula or name; for "unreadable" the text typed; for "error" the error message */
  text: string;
  /** the number of structures shown */
  n: number;
  /** "unreadable": letters that are no element symbol */
  element?: string | null;
}

const en = {
  title: "Formula Translator: every structure behind a formula or a name",
  skip: "Skip to content",
  brand: "Formula Translator",
  language: "Language",
  nameStyle: "Name style",
  styles: { current: "but-2-ene", older: "2-butene" },
  heading: "The formula translator for chemistry class",
  lead: "Type a formula or a name, or draw the structure. You get every possible structure, drawn and named by the IUPAC rules, and each step is explained.",
  nameEntry: "Name or SMILES",
  hints: { molecular: "C5H10", condensed: "CH3CH2OH", displayed: "Draw every atom", skeletal: "Draw the lines", name: "but-2-ene, toluene", build: "Choose the parts" },
  help: {
    molecular: "Only the elements and their numbers, for example C4H9Cl.",
    condensed: "Each carbon with its hydrogens, side groups in brackets, for example CH3CH(CH3)CH3.",
    name: "A name in English or German, a common name such as toluene, or SMILES.",
  },
  convert: "Convert",
  build: "Build structure",
  enterAs: "Enter as",
  draw: {
    displayed: "Draw every atom and every bond, hydrogens included. Then show the result: you get the name and every other formula.",
    skeletal: "Draw the carbon chain as lines: each corner and each end is a carbon atom. Write only atoms other than carbon. Then show the result.",
    loading: "Loading the drawing editor …",
    failed: "The drawing editor could not be loaded. Try the Structure Builder instead.",
  },
  examples: "Try",
  structures: "Possible structures",
  readAs: (text: ReactNode, kind: string): ReactNode => (
    <>
      Your input was read as: <b className="font-medium text-ink">{text}</b> ({kind}).
    </>
  ),
  kinds: { molecular: "molecular formula", condensed: "condensed structural formula", smiles: "SMILES", name: "name", common: "common name" } satisfies Record<Kind, string>,
  changed: "Corrected",
  changes: { case: "capital letters", spaces: "spaces removed" } satisfies Record<Change, string>,
  didYouMean: "Did you mean …?",
  /** `F`: the formula or name, formulas set with subscripts */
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
        if (s.n === 0) return <>{F} has too many possible structures to list. Type a structural formula or a name for one exact structure.</>;
        return (
          <>
            {F} has at least {s.n} possible {structures}. Here {s.n === 1 ? "is the first" : `are the first ${s.n}`}. Type a structural formula or a name for one exact structure.
          </>
        );
      case "read":
        return s.n === 1 ? <>{F} stands for one structure.</> : <>{F} can stand for {s.n} structures.</>;
      case "built":
        return s.n > 1 ? <>Your structure has {s.n} forms at its double bonds.</> : <>This is the structure you made.</>;
      case "none":
        return <>No structure is possible for {F}.</>;
      case "impossible":
        return <>No structure is possible for {F}: the number of hydrogen atoms does not fit.</>;
      case "tooLarge":
        return <>{F} is too large. Structures can be listed for up to 63 atoms other than hydrogen.</>;
      case "outOfScope":
        return <>{F} is outside what this app covers. It lists structures for compounds of carbon with H, N, O, F, Cl, Br and I.</>;
      case "choose":
        return <>“{s.text}” can be read in more than one way.</>;
      case "unreadable":
        return s.element ? <>We could not read “{s.element}” as an element.</> : <>We could not read “{s.text}” as a formula or a name.</>;
      case "error":
        return <>Something went wrong: {s.text}</>;
    }
  },
  orBuild: "You can also put the structure together step by step:",
  notNamed: "not named yet",
  notNamedHeading: "Not named yet",
  noSteps: "Step-by-step naming isn’t available for this compound class yet.",
  showGroup: (n: number) => `Show ${n} structure${n === 1 ? "" : "s"}`,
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
  molecular: "Molecular formula",
  skeletal: "Skeletal formula",
  displayed: "Displayed formula",
  condensed: "Condensed structural formula",
  resonance: {
    heading: "Resonance structures",
    form: (i: number) => `resonance structure ${i}`,
    note: (n: number) =>
      "The double bonds of an aromatic ring can be drawn in more than one way. No single drawing is the real structure: the electrons of the double bonds are spread over the whole ring. The arrow ↔ means resonance, which is not a reaction." +
      (n > 2 ? ` This compound has ${n} such drawings; here are two of them.` : ""),
  },
  noCondensed: "A ring cannot be written on one line.",
  export: { png: "PNG", svg: "SVG", print: "Print / PDF", label: "Save this result", legend: "Bold blue: main chain. Underlined orange: side group." },
  analysis: {
    heading: "Hydrocarbon analysis",
    type: "Type",
    derivative: (classes: string) => `substituted hydrocarbon (derivative): ${classes}`,
    skeleton: "Carbon skeleton",
    saturation: "Saturation",
    saturated: "saturated",
    unsaturated: "unsaturated",
    dbe: "Degree of unsaturation",
    bonds: "Bonds",
    inventory: (double: number, triple: number, aromatic: number) => `C=C: ${double} · C≡C: ${triple} · benzene rings: ${aromatic}`,
    carbons: "Carbon atoms",
    parent: (ring: boolean): string => (ring ? "Parent ring" : "Parent chain"),
    parentValue: (n: number, stem: string) => `${n} (${stem}-)`,
    groups: "Side groups",
    noGroups: "none",
    columns: ["Group", "Formula", "On carbon", "Count"],
    general: "General formula",
    fits: (formula: ReactNode, meaning: string): ReactNode => (
      <>
        fits {formula} ({meaning})
      </>
    ),
    fitsNone: "fits none of the hydrocarbon series",
    why: "Why",
    reason: (double: number, triple: number, rings: number, aromatic: number, type: string) =>
      aromatic
        ? `It contains a benzene ring. Carbon skeleton: ${type}.`
        : `It contains ${double} C=C double bond${double === 1 ? "" : "s"}, ${triple} C≡C triple bond${triple === 1 ? "" : "s"} and ${rings} ring${rings === 1 ? "" : "s"}. Carbon skeleton: ${type}.`,
  },
  explain: {
    heading: "Explanation",
    tabs: "Explanation for",
    generalOnly: "General steps only",
    tryFirst: "Try it first",
    rule: "General rule",
    example: "In this example",
    next: "Next step",
    all: "Show all steps",
    showAnswer: "Show answer",
    right: "Right",
    wrong: "Not quite",
    answerIs: "The answer is",
    step: (i: number, n: number) => `Step ${i} of ${n}`,
    iupac: "IUPAC rule",
    drawing: "The atoms of this step are marked.",
  },
  builder: {
    heading: "Build a structure",
    lead: "Choose the parts. The drawing follows every choice. Hydrogen atoms are added for you.",
    close: "Close",
    parent: "Parent",
    kinds: { chain: "Chain", ring: "Ring", benzene: "Benzene ring" },
    length: "Carbon atoms",
    fewer: "One carbon atom fewer",
    more: "One carbon atom more",
    bonds: "Bonds",
    orders: ["single", "double", "triple"],
    bondNames: ["single bond", "double bond", "triple bond"],
    groups: "Side groups",
    group: "Group",
    on: "on",
    add: "Add group",
    remove: "Remove",
    groupWord: (name: string) => `${name} group`,
    form: "Form at the double bond",
    forms: { Z: "same side (Z)", E: "opposite sides (E)" },
    preview: "Preview",
    show: "Show result",
    reason: (carbon: number, bonds: number) => `A carbon atom can form only 4 bonds. C${carbon} would have ${bonds} bonds with this choice.`,
    has: (carbon: number, items: string) => `C${carbon} already has: ${items}.`,
    notPossible: (options: string) => `Not possible: ${options}.`,
    full: (carbons: string) => `Full: ${carbons}.`,
    allFull: "Every carbon atom already has 4 bonds.",
  },
  privacy: "Runs in your browser. Nothing you type is sent to a server.",
  privacyLink: "Privacy and licences",
  back: "Back to the translator",
  credits: (surge: ReactNode, rdkit: ReactNode): ReactNode => (
    <>
      Structures by {surge}, drawings by {rdkit}.
    </>
  ),
  privacyPage: {
    title: "Privacy and licences",
    sections: [
      [
        "No data leaves your browser",
        "Everything this app does happens in your browser: reading your input, finding structures, naming, drawing and exporting. Nothing you type is sent to a server. The app has no accounts, sets no cookies and uses no tracking or analytics tools. It loads no fonts or scripts from other servers.",
      ],
      [
        "What is stored in your browser",
        "The app stores up to three settings in your browser (localStorage): the language (lang), the name style (nameStyle) and the “Try it first” switch (tryFirst). A setting is stored only when you change it. The app reads these settings back only to show your choices. This storage is needed for a function you asked for, so no consent banner is shown (§ 25 (2) No. 2 TDDDG). You can delete the settings at any time in your browser.",
      ],
      [
        "The host of this website",
        "The files of this app are delivered by GitHub Pages (GitHub, Inc.). GitHub may log the IP addresses of visitors for its own security. The owner of this app has no access to those logs. GitHub's privacy statement explains the details.",
      ],
      [
        "Open-source software",
        "This app uses RDKit (BSD 3-Clause licence) for structures and drawings, the JSME editor (BSD 3-Clause licence) for drawing structures, Surge with nauty (Apache-2.0 licence) to list structures, React (MIT licence) and the typeface IBM Plex Sans (SIL Open Font Licence 1.1). OPSIN (MIT licence) checks the names during development and is not part of the app.",
      ],
    ],
    host: "GitHub's privacy statement",
  },
};

const de: typeof en = {
  title: "Formelübersetzer: jede Struktur hinter einer Formel oder einem Namen",
  skip: "Zum Inhalt springen",
  brand: "Formelübersetzer",
  language: "Sprache",
  nameStyle: "Schreibweise der Namen",
  styles: { current: "But-2-en", older: "2-Buten" },
  heading: "Der Formelübersetzer für den Chemieunterricht",
  lead: "Gib eine Formel oder einen Namen ein, oder zeichne die Struktur. Du bekommst jede mögliche Struktur, gezeichnet und nach den IUPAC-Regeln benannt, und jeder Schritt wird erklärt.",
  nameEntry: "Name oder SMILES",
  hints: { molecular: "C5H10", condensed: "CH3CH2OH", displayed: "Jedes Atom zeichnen", skeletal: "Linien zeichnen", name: "But-2-en, Toluol", build: "Teile auswählen" },
  help: {
    molecular: "Nur die Elemente und ihre Anzahl, zum Beispiel C4H9Cl.",
    condensed: "Jedes Kohlenstoffatom mit seinen Wasserstoffatomen, Seitengruppen in Klammern, zum Beispiel CH3CH(CH3)CH3.",
    name: "Ein Name auf Deutsch oder Englisch, ein Trivialname wie Toluol oder SMILES.",
  },
  convert: "Umwandeln",
  build: "Struktur bauen",
  enterAs: "Eingeben als",
  draw: {
    displayed: "Zeichne jedes Atom und jede Bindung, auch die Wasserstoffatome. Dann zeig das Ergebnis: Du bekommst den Namen und jede andere Formel.",
    skeletal: "Zeichne die Kohlenstoffkette als Linien: Jede Ecke und jedes Ende ist ein Kohlenstoffatom. Schreib nur Atome, die kein Kohlenstoff sind. Dann zeig das Ergebnis.",
    loading: "Der Zeicheneditor wird geladen …",
    failed: "Der Zeicheneditor konnte nicht geladen werden. Nimm stattdessen den Strukturbaukasten.",
  },
  examples: "Beispiele",
  structures: "Mögliche Strukturen",
  readAs: (text, kind) => (
    <>
      Deine Eingabe wurde gelesen als: <b className="font-medium text-ink">{text}</b> ({kind}).
    </>
  ),
  kinds: { molecular: "Summenformel", condensed: "Halbstrukturformel (Mischformel)", smiles: "SMILES", name: "Name", common: "Trivialname" },
  changed: "Korrigiert",
  changes: { case: "Großbuchstaben", spaces: "Leerzeichen entfernt" },
  didYouMean: "Meintest du …?",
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
        if (s.n === 0) return <>{F} hat zu viele mögliche Strukturen, um sie aufzulisten. Gib für genau eine Struktur eine Strukturformel oder einen Namen ein.</>;
        return (
          <>
            {F} hat mindestens {s.n} {structures}. Hier {s.n === 1 ? "ist die erste" : `sind die ersten ${s.n}`}. Gib für genau eine Struktur eine Strukturformel oder einen Namen ein.
          </>
        );
      case "read":
        return s.n === 1 ? <>{F} steht für eine Struktur.</> : <>{F} kann für {s.n} Strukturen stehen.</>;
      case "built":
        return s.n > 1 ? <>Deine Struktur hat {s.n} Formen an ihren Doppelbindungen.</> : <>Das ist die Struktur, die du erstellt hast.</>;
      case "none":
        return <>Für {F} ist keine Struktur möglich.</>;
      case "impossible":
        return <>Für {F} ist keine Struktur möglich: Die Anzahl der Wasserstoffatome passt nicht.</>;
      case "tooLarge":
        return <>{F} ist zu groß. Strukturen können für bis zu 63 Atome außer Wasserstoff aufgelistet werden.</>;
      case "outOfScope":
        return <>{F} liegt außerhalb dessen, was diese App abdeckt. Sie listet Strukturen für Verbindungen aus Kohlenstoff mit H, N, O, F, Cl, Br und I auf.</>;
      case "choose":
        return <>„{s.text}“ lässt sich auf mehrere Arten lesen.</>;
      case "unreadable":
        return s.element ? <>„{s.element}“ konnte nicht als Element gelesen werden.</> : <>„{s.text}“ konnte nicht als Formel oder Name gelesen werden.</>;
      case "error":
        return <>Etwas ist schiefgegangen: {s.text}</>;
    }
  },
  orBuild: "Du kannst die Struktur auch Schritt für Schritt zusammensetzen:",
  notNamed: "noch nicht benannt",
  notNamedHeading: "Noch nicht benannt",
  noSteps: "Für diese Stoffklasse gibt es noch keine schrittweise Benennung.",
  showGroup: (n) => (n === 1 ? "1 Struktur anzeigen" : `${n} Strukturen anzeigen`),
  mainChain: "Hauptkette",
  mainRing: "Hauptring",
  sideGroup: "Seitengruppe",
  ez: {
    E: "E = entgegen: Die Gruppen mit der höheren Priorität liegen auf entgegengesetzten Seiten der Doppelbindung.",
    Z: "Z = zusammen: Die Gruppen mit der höheren Priorität liegen auf derselben Seite der Doppelbindung.",
  },
  alsoWritten: "auch geschrieben",
  otherLanguage: "Englischer Name",
  molecular: "Summen\u00adformel",
  skeletal: "Skelett\u00adformel",
  displayed: "Struktur\u00adformel",
  condensed: "Halb\u00adstruktur\u00adformel (Misch\u00adformel)",
  resonance: {
    heading: "Mesomere Grenzstrukturen (Resonanzstrukturen)",
    form: (i) => `Grenzstruktur ${i}`,
    note: (n) =>
      "Die Doppelbindungen eines aromatischen Rings kann man auf mehr als eine Art zeichnen. Keine Zeichnung allein ist die wirkliche Struktur: Die Elektronen der Doppelbindungen sind über den ganzen Ring verteilt. Der Pfeil ↔ steht für Mesomerie und nicht für eine Reaktion." +
      (n > 2 ? ` Diese Verbindung hat ${n} solche Zeichnungen, hier stehen zwei davon.` : ""),
  },
  noCondensed: "Ein Ring lässt sich nicht in einer Zeile schreiben.",
  export: { png: "PNG", svg: "SVG", print: "Drucken / PDF", label: "Dieses Ergebnis speichern", legend: "Fett und blau: Hauptkette. Unterstrichen und orange: Seitengruppe." },
  analysis: {
    heading: "Kohlenwasserstoff-Analyse",
    type: "Typ",
    derivative: (classes) => `substituierter Kohlenwasserstoff (Derivat): ${classes}`,
    skeleton: "Kohlenstoffgerüst",
    saturation: "Sättigung",
    saturated: "gesättigt",
    unsaturated: "ungesättigt",
    dbe: "Doppelbindungsäquivalente",
    bonds: "Bindungen",
    inventory: (double, triple, aromatic) => `C=C: ${double} · C≡C: ${triple} · Benzolringe: ${aromatic}`,
    carbons: "Kohlenstoffatome",
    parent: (ring) => (ring ? "Hauptring" : "Hauptkette"),
    parentValue: (n, stem) => `${n} (${stem.replace(/^./, (c) => c.toUpperCase())}-)`,
    groups: "Seitengruppen",
    noGroups: "keine",
    columns: ["Gruppe", "Formel", "Am Kohlenstoff", "Anzahl"],
    general: "Allgemeine Formel",
    fits: (formula, meaning) => (
      <>
        passt zu {formula} ({meaning})
      </>
    ),
    fitsNone: "passt zu keiner Reihe der Kohlenwasserstoffe",
    why: "Warum",
    reason: (double, triple, rings, aromatic, type) =>
      aromatic
        ? `Die Verbindung enthält einen Benzolring: ${type}.`
        : `Die Verbindung enthält ${double} C=C-Doppelbindung${double === 1 ? "" : "en"}, ${triple} C≡C-Dreifachbindung${triple === 1 ? "" : "en"} und ${rings} Ring${rings === 1 ? "" : "e"}. Kohlenstoffgerüst: ${type}.`,
  },
  explain: {
    heading: "Erklärung",
    tabs: "Erklärung für",
    generalOnly: "Nur allgemeine Schritte",
    tryFirst: "Erst selbst versuchen",
    rule: "Allgemeine Regel",
    example: "In diesem Beispiel",
    next: "Nächster Schritt",
    all: "Alle Schritte zeigen",
    showAnswer: "Antwort zeigen",
    right: "Richtig",
    wrong: "Nicht ganz",
    answerIs: "Die Antwort ist",
    step: (i, n) => `Schritt ${i} von ${n}`,
    iupac: "IUPAC-Regel",
    drawing: "Die Atome dieses Schritts sind markiert.",
  },
  builder: {
    heading: "Eine Struktur bauen",
    lead: "Wähle die Teile aus. Die Zeichnung folgt jeder Auswahl. Wasserstoffatome werden für dich ergänzt.",
    close: "Schließen",
    parent: "Stamm",
    kinds: { chain: "Kette", ring: "Ring", benzene: "Benzolring" },
    length: "Kohlenstoffatome",
    fewer: "Ein Kohlenstoffatom weniger",
    more: "Ein Kohlenstoffatom mehr",
    bonds: "Bindungen",
    orders: ["einfach", "doppelt", "dreifach"],
    bondNames: ["Einfachbindung", "Doppelbindung", "Dreifachbindung"],
    groups: "Seitengruppen",
    group: "Gruppe",
    on: "an",
    add: "Gruppe hinzufügen",
    remove: "Entfernen",
    groupWord: (name) => `${name}gruppe`,
    form: "Form an der Doppelbindung",
    forms: { Z: "dieselbe Seite (Z)", E: "entgegengesetzte Seiten (E)" },
    preview: "Vorschau",
    show: "Ergebnis zeigen",
    reason: (carbon, bonds) => `Ein Kohlenstoffatom kann nur 4 Bindungen bilden. C${carbon} hätte mit dieser Wahl ${bonds} Bindungen.`,
    has: (carbon, items) => `C${carbon} hat schon: ${items}.`,
    notPossible: (options) => `Nicht möglich: ${options}.`,
    full: (carbons) => `Voll: ${carbons}.`,
    allFull: "Jedes Kohlenstoffatom hat schon 4 Bindungen.",
  },
  privacy: "Läuft in deinem Browser. Nichts, was du eingibst, wird an einen Server gesendet.",
  privacyLink: "Datenschutz und Lizenzen",
  back: "Zurück zum Übersetzer",
  credits: (surge, rdkit) => (
    <>
      Strukturen von {surge}, Zeichnungen von {rdkit}.
    </>
  ),
  privacyPage: {
    title: "Datenschutz und Lizenzen",
    sections: [
      [
        "Keine Daten verlassen deinen Browser",
        "Alles, was diese App tut, geschieht in deinem Browser: das Lesen der Eingabe, das Finden der Strukturen, das Benennen, das Zeichnen und das Exportieren. Nichts, was du eingibst, wird an einen Server gesendet. Die App hat keine Konten, setzt keine Cookies und nutzt keine Tracking- oder Analysewerkzeuge. Sie lädt keine Schriften oder Skripte von anderen Servern.",
      ],
      [
        "Was in deinem Browser gespeichert wird",
        "Die App speichert bis zu drei Einstellungen in deinem Browser (localStorage): die Sprache (lang), die Schreibweise der Namen (nameStyle) und den Schalter „Erst selbst versuchen“ (tryFirst). Eine Einstellung wird nur gespeichert, wenn du sie änderst. Die App liest diese Einstellungen nur aus, um deine Auswahl anzuzeigen. Diese Speicherung ist für eine von dir gewünschte Funktion nötig, deshalb erscheint kein Einwilligungsbanner (§ 25 Abs. 2 Nr. 2 TDDDG). Du kannst die Einstellungen jederzeit in deinem Browser löschen.",
      ],
      [
        "Der Anbieter des Webspeichers",
        "Die Dateien dieser App werden von GitHub Pages (GitHub, Inc.) ausgeliefert. GitHub kann die IP-Adressen der Besucher zu eigenen Sicherheitszwecken protokollieren. Wer diese App betreibt, hat keinen Zugriff auf diese Protokolle. Einzelheiten stehen in der Datenschutzerklärung von GitHub.",
      ],
      [
        "Open-Source-Software",
        "Diese App nutzt RDKit (BSD-3-Clause-Lizenz) für Strukturen und Zeichnungen, den JSME-Editor (BSD-3-Clause-Lizenz) zum Zeichnen von Strukturen, Surge mit nauty (Apache-2.0-Lizenz) zum Auflisten der Strukturen, React (MIT-Lizenz) und die Schrift IBM Plex Sans (SIL Open Font License 1.1). OPSIN (MIT-Lizenz) prüft die Namen während der Entwicklung und ist nicht Teil der App.",
      ],
    ],
    host: "Datenschutzerklärung von GitHub",
  },
};

export const TEXT: Record<Lang, typeof en> = { en, de };
