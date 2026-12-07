// The texts of the Explanation panel (§4.5) in English and German.
// Every step has a general rule, which holds for any compound, and an example part for the compound on screen.
// `de` has the type of `en`, so a text that is missing in German does not compile.
import type { Lang } from "../names/tables";

const s = (n: number) => (n === 1 ? "" : "s");

const en = {
  and: "and",
  none: "none",
  tabs: { name: "Name", molecular: "Molecular formula", condensed: "Condensed formula", displayed: "Displayed formula", skeletal: "Skeletal formula", analysis: "Analysis" },
  types: {
    alkane: "alkane",
    cycloalkane: "cycloalkane",
    alkene: "alkene",
    cycloalkene: "cycloalkene",
    alkyne: "alkyne",
    cycloalkyne: "cycloalkyne",
    enyne: "alkene + alkyne",
    arene: "aromatic compound (arene)",
  },
  classes: {
    acid: "carboxylic acid",
    ester: "ester",
    aldehyde: "aldehyde",
    ketone: "ketone",
    alcohol: "alcohol",
    phenol: "phenol",
    amine: "amine",
    ether: "ether",
    halo: "halogen compound",
    nitro: "nitro compound",
    heterocycle: "heterocycle",
  },
  series: { "CnH2n+2": "alkane", CnH2n: "alkene or cycloalkane", "CnH2n-2": "alkyne, diene or cycloalkene", "CnH2n-6": "benzene and its alkyl derivatives" },
  /** headings of the groups in the list of structures (§4.4) */
  families: {
    alkane: "Alkanes",
    cycloalkane: "Cycloalkanes",
    alkene: "Alkenes",
    cycloalkene: "Cycloalkenes",
    alkyne: "Alkynes",
    cycloalkyne: "Cycloalkynes",
    enyne: "Enynes (double and triple bond)",
    arene: "Aromatic compounds",
    halo: "Halogen compounds",
    nitro: "Nitro compounds",
    alcohol: "Alcohols",
    phenol: "Phenols",
    ether: "Ethers",
    aldehyde: "Aldehydes",
    ketone: "Ketones",
    acid: "Carboxylic acids",
    ester: "Esters",
    amine: "Amines",
    heterocycle: "Heterocycles (rings with oxygen or nitrogen)",
    other: "Other possible structures (step-by-step naming not available)",
  },
  name: {
    principal: {
      title: "Find the principal group",
      rule: "A characteristic group gives the name its ending. If a compound has several kinds of groups, only the highest one in this order gives the ending: carboxylic acid, ester, aldehyde, ketone, alcohol, amine. The lower ones are named as prefixes: oxo (=O), hydroxy (–OH), amino (–NH2). Halogen atoms, nitro groups and ether groups (alkoxy) are always prefixes.",
      /** one group, several groups */
      groups: {
        ol: ["–OH group", "–OH groups"],
        amine: ["–NH2 group (amine)", "amine groups"],
        one: ["C=O group inside the parent (ketone)", "C=O groups inside the parent (ketone)"],
        al: ["–CHO group (aldehyde)", "–CHO groups (aldehyde)"],
        oic: ["–COOH group (carboxylic acid)", "–COOH groups (carboxylic acid)"],
        oate: ["ester group (–COO–)", "ester groups (–COO–)"],
        carbaldehyde: ["–CHO group on the ring (aldehyde)", "–CHO groups on the ring (aldehyde)"],
        carboxylic: ["–COOH group on the ring (carboxylic acid)", "–COOH groups on the ring (carboxylic acid)"],
        carboxylate: ["ester group on the ring", "ester groups on the ring"],
      },
      example: (n: number, group: string, ending: string, locants: string) => `This compound has ${n === 1 ? "one" : n} ${group}, on C${locants}. The name ends in ${ending}.`,
      ask: "Which ending does this group give the name?",
    },
    chain: {
      title: "Find the parent chain",
      rule: "The parent chain is a continuous chain of carbon atoms. Take the chain with the most principal groups, then the one with the most double and triple bonds, then the longest one. Every carbon group that is not part of this chain is a side group.",
      example: (n: number, stem: string, several: boolean) =>
        `The parent chain has ${n} carbon atom${s(n)}. Its stem is “${stem}”.` + (several ? " More than one chain fits here. The next steps decide between them, or they give the same name." : ""),
      ask: "How many carbon atoms does the parent chain have?",
    },
    ring: {
      title: "Find the parent ring",
      rule: "A ring of carbon atoms is the parent rather than a chain, unless a chain carries more principal groups. The name of a ring starts with “cyclo”.",
      example: (n: number, stem: string) => `The ring has ${n} carbon atoms. Its stem is “cyclo${stem}”.`,
      ask: "How many carbon atoms does the parent ring have?",
    },
    benzene: {
      title: "Find the parent ring",
      rule: "A ring of six carbon atoms in which three double bonds alternate with single bonds is a benzene ring. It keeps its own name: benzene. A benzene ring with one principal group has a name of its own: phenol (–OH), aniline (–NH2), benzaldehyde (–CHO), benzoic acid (–COOH).",
      example: (retained: string | null): string =>
        retained ? `This compound has a benzene ring with one principal group. The parent has a name of its own: ${retained}.` : "This compound has a benzene ring. The parent is benzene.",
      ask: "How many carbon atoms does a benzene ring have?",
    },
    bicyclo: {
      title: "Find the parent ring system",
      rule: "Two rings that share two or more atoms form a bicyclic system. The two atoms where the rings meet are the bridgeheads. The name is “bicyclo”, then in square brackets the numbers of atoms on the three paths between the bridgeheads, largest first, then the stem for all ring atoms together.",
      example: (sizes: number[], total: number, stem: string) => `The three paths between the bridgeheads have ${sizes.join(", ")} atoms, and the system has ${total} atoms in all: “${stem}”.`,
      ask: "How many carbon atoms does the ring system have in all?",
      numbering: "Numbering starts at one bridgehead. It goes around the longest path to the other bridgehead, comes back around the next longest path, and ends with the shortest path. Among the ways this allows, the lowest numbers go first to the principal group, then to the double bonds, then to the side groups.",
    },
    spiro: {
      title: "Find the parent ring system",
      rule: "Two rings that share exactly one atom form a spiro compound. The name is “spiro”, then in square brackets the number of atoms of each ring without the shared atom, smaller first, then the stem for all ring atoms together.",
      example: (sizes: number[], total: number, stem: string) => `Next to the shared atom the rings have ${sizes.join(" and ")} atoms, and the system has ${total} atoms in all: “${stem}”.`,
      ask: "How many carbon atoms does the ring system have in all?",
      numbering: "Numbering starts in the smaller ring, at an atom next to the shared atom. It goes around the smaller ring, through the shared atom, and around the larger ring. Among the ways this allows, the lowest numbers go first to the principal group, then to the double bonds, then to the side groups.",
    },
    naphthalene: {
      title: "Find the parent ring system",
      rule: "Two benzene rings that share two carbon atoms form naphthalene. It keeps its own name.",
      example: "This compound has two fused benzene rings. The parent is naphthalene.",
      ask: "How many carbon atoms does naphthalene have?",
      numbering: "Naphthalene has a fixed numbering: 1 to 4 around one ring and 5 to 8 around the other, each starting next to a shared atom. The two shared atoms are 4a and 8a; they carry no groups. Among the four ways this allows, the lowest numbers go first to the principal group, then to the side groups.",
    },
    assembly: {
      title: "Find the parent ring assembly",
      rule: "Two equal rings joined by a single bond form a ring assembly. Its name is “bi” and the name of the ring, with the locants of the two joined atoms: 1,1′-biphenyl for two benzene rings, 1,1′-bi(cyclohexane) for two cyclohexane rings.",
      example: (name: string) => `This compound has two equal rings joined by one bond. The parent is ${name}.`,
      ask: "How many carbon atoms does the ring assembly have in all?",
      numbering: "Each ring is numbered from the atom that joins it to the other ring: 1, 2, 3 … in one ring and 1′, 2′, 3′ … (“one prime”, “two prime”) in the other. The lowest numbers go first to the principal group, then to the side groups. A number without a prime is lower than the same number with one: 2 < 2′ < 3.",
    },
    hetero: {
      title: "Find the parent ring",
      rule: "A ring that contains an atom other than carbon is a heterocycle. Common heterocycles have names of their own, for example oxirane, oxolane, piperidine, pyridine and furan. A heterocycle is the parent rather than a ring of carbon atoms only.",
      example: (name: string) => `This ring is called ${name}.`,
      ask: "How many atoms does this ring have, carbon or not?",
      numbering: "In a heterocycle the atom that is not carbon gets the number 1. Oxygen comes before nitrogen. The numbering then runs in the direction that gives the lowest numbers first to the other such atoms, then to the principal group, then to the side groups.",
    },
    numbering: {
      title: (ring: boolean): string => (ring ? "Number the ring" : "Number the parent chain"),
      rule: "Number the carbon atoms of the parent so that the lowest numbers (locants) go first to the principal group, then to the double and triple bonds, then to the side groups. If that still leaves a tie, the side group that comes first in the alphabet gets the lower number.",
      labels: { suffix: "principal group", multiple: "double and triple bonds", groups: "side groups" },
      example: (items: string[]) => `Locants with this numbering: ${items.join("; ")}. Numbering from the other end gives higher numbers, or the same ones.`,
      ask: { suffix: "Which is the lowest locant of the principal group?", multiple: "Which is the lowest locant of a double or triple bond?", groups: "Which is the lowest locant of a side group?" },
    },
    multiple: {
      title: "Name the double and triple bonds",
      rule: "With single bonds only, the stem is followed by -ane. A double bond changes this to -ene, a triple bond to -yne. The locant is the lower number of the two carbon atoms of the bond. Two double bonds give -diene, three give -triene.",
      double: (n: number, locants: string, ending: string) => `Double bond${s(n)} starting at C${locants}: “${ending}”.`,
      triple: (n: number, locants: string, ending: string) => `Triple bond${s(n)} starting at C${locants}: “${ending}”.`,
      ask: { double: "Which ending does a double bond give?", triple: "Which ending does a triple bond give?" },
    },
    groups: {
      title: "Name the side groups",
      rule: "A carbon side group is named after its number of carbon atoms, with the ending -yl: methyl (1), ethyl (2), propyl (3). A halogen atom is fluoro, chloro, bromo or iodo, and an –NO2 group is nitro. A branched side group is numbered from the atom that is bound to the parent, and its name stands in parentheses.",
      /** `locant`: a number, or N for a group on the nitrogen of an amine */
      item: (name: string, locant: string) => `${name} on ${locant === "N" ? "N" : `C${locant}`}`,
      example: (items: string[]) => `Side groups here: ${items.join("; ")}.`,
      ask: (locant: string) => `What is the side group on ${locant === "N" ? "the nitrogen atom" : `C${locant}`} called?`,
    },
    multipliers: {
      title: "Count equal side groups",
      rule: "Equal side groups are named once, with di- (2), tri- (3) or tetra- (4) in front. Each group keeps its own locant, also when two groups are on the same carbon atom: 2,2-dimethyl.",
      item: (n: number, name: string, written: string) => `${n} × ${name}: “${written}”`,
      example: (items: string[]) => `Here: ${items.join("; ")}.`,
      ask: (n: number) => `Which prefix stands for ${n} equal groups?`,
    },
    alphabetical: {
      title: "Order the side groups by alphabet",
      rule: "Different side groups are written in alphabetical order. The prefixes di-, tri- and tetra- do not count: ethyl comes before dimethyl.",
      example: (names: string[]) => `Order here: ${names.join(", ")}.`,
      ask: "Which side group is written first?",
    },
    stereo: {
      title: "Find the form at the double bond: E or Z",
      rule: "The two ends of a double bond cannot turn against each other. If each carbon atom of the double bond carries two different groups, the compound has two forms. On each carbon atom, the group whose first atom has the higher atomic number has priority. Z = zusammen (together): the two priority groups are on the same side. E = entgegen (opposite): they are on opposite sides.",
      item: (from: number, to: number, ez: "E" | "Z") => `At the double bond C${from}=C${to}, the priority groups are on ${ez === "Z" ? "the same side: Z" : "opposite sides: E"}.`,
      ask: (from: number, to: number) => `Where are the priority groups at the double bond C${from}=C${to}?`,
      choices: { Z: "On the same side (Z)", E: "On opposite sides (E)" },
    },
    ester: {
      title: "Name the group on the oxygen atom",
      rule: "An ester is named in two parts. The first part is the carbon group on the single-bonded oxygen atom, named like a side group. The second part is the acid part with the ending -oate. In English the two parts are two words: ethyl ethanoate.",
      example: (alkyl: string) => `The group on the oxygen atom is ${alkyl}.`,
    },
    assemble: {
      title: "Put the name together",
      rule: "Write the side groups with their locants first, then the stem, then the endings. Numbers are separated by commas. Numbers and letters are separated by hyphens. A locant is left out where only one position is possible, as in ethene or chloromethane.",
      example: (name: string, other: string | null) => `The name is ${name}.` + (other ? ` In the other name style it is ${other}.` : ""),
    },
  },
  molecular: {
    count: {
      title: "Count the atoms",
      rule: "The molecular formula gives the number of atoms of each element in one molecule. In a skeletal formula, count each corner and each line end as one carbon atom, and fill each carbon atom up to 4 bonds with hydrogen atoms.",
      example: (counts: string) => `This molecule has ${counts}.`,
      ask: "How many hydrogen atoms does the molecule have?",
    },
    write: {
      title: "Write the formula",
      rule: "Write carbon first, then hydrogen, then the other elements in alphabetical order. The number of atoms follows each symbol as a subscript. The number 1 is not written.",
      example: (formula: string) => `The molecular formula is ${formula}.`,
    },
  },
  condensed: {
    atoms: {
      title: "Write the chain atom by atom",
      rule: "Follow the main chain from one end to the other. Write each carbon atom with its hydrogen atoms: CH3 at an end, CH2 inside the chain, CH or C where side groups are bound. A carbon atom has 4 bonds, so its number of hydrogen atoms is 4 minus its bonds to other atoms.",
      example: (parts: string) => `Along the chain: ${parts}.`,
      ask: "How many hydrogen atoms has a carbon atom with two single bonds to other carbon atoms?",
    },
    groups: {
      title: "Add the side groups",
      rule: "A side group stands in parentheses directly after the carbon atom that carries it. Two equal groups on one atom get a 2 after the parenthesis. A halogen atom is written directly after the hydrogen atoms: CH2Cl.",
      example: (groups: string) => (groups ? `Side groups here: ${groups}.` : "This compound has no side groups."),
    },
    bonds: {
      title: "Show the bonds",
      rule: "A single bond is a dash, and it may be left out. A double bond is written =, a triple bond ≡.",
      example: (line: string) => `The condensed formula is ${line}.`,
    },
    ring: {
      title: "Rings have no condensed formula",
      rule: "A condensed formula lists the atoms of a chain on one line, from one end to the other. A ring has no ends. Use the skeletal formula or the displayed formula for a ring.",
      example: "This compound contains a ring.",
    },
  },
  displayed: {
    counts: {
      title: "Start from the atom counts",
      rule: "A displayed formula shows every atom and every bond. The molecular formula tells you which atoms the drawing must contain.",
      example: (formula: string, counts: string) => `${formula}: ${counts}.`,
    },
    backbone: {
      title: "Draw the carbon backbone",
      rule: "Join the carbon atoms first. A carbon atom forms 4 bonds and a hydrogen atom forms 1 bond, so hydrogen atoms can only sit at the outside.",
      chain: (n: number, locants: string) => `Here: a chain of ${n} carbon atom${s(n)}` + (locants ? `, with side groups on C${locants}.` : "."),
      ring: (n: number, locants: string) => `Here: a ring of ${n} carbon atoms` + (locants ? `, with side groups on C${locants}.` : "."),
      assembly: (n: number, locants: string) => `Here: two rings of ${n} carbon atoms each, joined by one bond` + (locants ? `, with side groups on C${locants}.` : "."),
      plain: (n: number) => `Here: ${n} carbon atom${s(n)}, joined as the drawing shows.`,
    },
    others: {
      title: "Add multiple bonds and other atoms",
      rule: "Draw a double bond as two lines and a triple bond as three lines. Then add the atoms that are neither carbon nor hydrogen, such as O or Cl.",
      example: (double: number, triple: number, others: string) => `Here: double bonds: ${double}; triple bonds: ${triple}; other atoms: ${others}.`,
    },
    hydrogens: {
      title: "Fill up with hydrogen atoms",
      rule: "Give every carbon atom as many hydrogen atoms as it needs to reach 4 bonds, and draw each C–H bond. Then count the atoms again.",
      example: (counts: string, formula: string) => `Check: ${counts}, as in ${formula}.`,
      ask: "How many bonds does every carbon atom have in the finished drawing?",
    },
  },
  skeletal: {
    chain: {
      title: "Draw the carbon atoms as corners",
      rule: "In a skeletal formula, the carbon chain is a zig-zag line. Every corner and every line end is a carbon atom. The letter C is not written.",
      example: (n: number) => `Here: ${n} carbon atom${s(n)}, so ${n} corner${s(n)} and line end${s(n)} in total.`,
      ask: "What does a corner in a skeletal formula stand for?",
      choices: ["A carbon atom", "A hydrogen atom", "A double bond", "An –OH group"],
    },
    hydrogens: {
      title: "Leave out the hydrogen atoms on carbon",
      rule: "Hydrogen atoms that are bound to carbon are not drawn. You find their number by filling each carbon atom up to 4 bonds.",
      example: (n: number) => `Here: ${n} hydrogen atom${s(n)} on carbon ${n === 1 ? "is" : "are"} not drawn.`,
    },
    others: {
      title: "Draw multiple bonds and write the other atoms",
      rule: "A double bond is two parallel lines, a triple bond is three. Atoms other than carbon are written with their symbol, together with the hydrogen atoms on them: OH.",
    },
  },
  analysis: {
    elements: {
      title: "Check the elements",
      rule: "A hydrocarbon contains only carbon and hydrogen. If a hydrogen atom is replaced by another atom or group, the compound is a substituted hydrocarbon (a derivative).",
      example: (formula: string, classes: string) => (classes ? `${formula} contains other atoms: a derivative (${classes}).` : `${formula} contains only C and H: a hydrocarbon.`),
    },
    bonds: {
      title: "Count double bonds, triple bonds and rings",
      rule: "Single bonds only: alkane. A C=C double bond: alkene. A C≡C triple bond: alkyne. A benzene ring: aromatic compound (arene). A ring of carbon atoms adds “cyclo”.",
      example: (double: number, triple: number, rings: number, aromatic: number, type: string) =>
        `Here: C=C double bonds: ${double}; C≡C triple bonds: ${triple}; rings: ${rings}; benzene rings: ${aromatic}. Carbon skeleton: ${type}.`,
      ask: "What is a hydrocarbon with one C=C double bond and no ring called?",
    },
    dbe: {
      title: "Work out the degree of unsaturation",
      rule: "The degree of unsaturation counts the double bonds and rings together. A triple bond counts as 2. It follows from the formula: (2·C + 2 + N − H − X) / 2, where X is the number of halogen atoms. A saturated compound without rings has the value 0.",
      example: (calculation: string, value: number) => `Here: ${calculation} = ${value}.`,
    },
    general: {
      title: "Compare with the general formula",
      rule: "Alkanes have the general formula CnH2n+2. Each double bond or ring removes 2 hydrogen atoms: CnH2n for alkenes and cycloalkanes, CnH2n−2 for alkynes. A halogen atom counts as a hydrogen atom here.",
      example: (general: string | null, meaning: string) => (general ? `The formula fits ${general} (${meaning}).` : "The formula fits none of these series."),
    },
  },
  isomers: {
    title: "Why are there several structures?",
    rule: "A molecular formula gives only the number of atoms of each element. It does not say how the atoms are joined. The same atoms can form a straight chain, a branched chain or a ring, and a double bond or a group can sit in different places. Compounds with the same molecular formula and different structures are called isomers.",
    example: (formula: string, groups: string) => `${formula}: ${groups}.`,
    dbe: (value: number) =>
      value === 0
        ? "Degree of unsaturation 0: every structure has single bonds only and no ring."
        : `Degree of unsaturation ${value}: every structure has ${value} double bond${s(value)} or ring${s(value)} in total. A triple bond counts as 2.`,
  },
  fromName: {
    heading: "From the name to the structure",
    split: {
      title: "Split the name into its parts",
      rule: "A name is built from side groups with their locants, a stem for the number of carbon atoms, an ending for the bonds (-ane, -ene, -yne) and, if there is one, an ending for the principal group (-ol, -al, -one, -oic acid, -amine).",
      example: (parts: string) => `Parts of this name: ${parts}.`,
    },
    parent: {
      title: "Draw the parent",
      rule: "The stem gives the number of carbon atoms: meth 1, eth 2, prop 3, but 4, pent 5, hex 6, hept 7, oct 8, non 9, dec 10. “cyclo” in front means that the atoms form a ring.",
      chain: (n: number) => `Here: ${n} carbon atom${s(n)} in a chain.`,
      ring: (n: number) => `Here: ${n} carbon atoms in a ring.`,
      rings: (n: number) => `Here: ${n} carbon atoms in two rings that share atoms.`,
      assembly: (n: number) => `Here: two rings of ${n} carbon atoms each, joined by one bond.`,
      benzene: "Here: a benzene ring, which has 6 carbon atoms.",
    },
    bonds: {
      title: "Place the double and triple bonds",
      rule: "The locant in front of -ene or -yne is the carbon atom at which the bond starts. Without such an ending, all bonds between the carbon atoms are single bonds.",
      none: "Here: no double or triple bonds to place.",
      benzene: "Here: the three double bonds of the benzene ring.",
      biphenyl: "Here: the three double bonds of each benzene ring.",
    },
    groups: {
      title: "Attach the groups",
      rule: "Each locant in front of a side group, or in front of the last ending, names the carbon atom that carries the group. Where the name gives no locant, only one position is possible. The endings -al and -oic acid always sit on carbon 1.",
      example: (items: string) => (items ? `Here: ${items}.` : "Here: no groups to attach."),
    },
    hydrogens: {
      title: "Fill up with hydrogen atoms",
      rule: "Give every carbon atom as many hydrogen atoms as it needs to reach 4 bonds. Count all atoms for the molecular formula.",
      example: (formula: string) => `Result: ${formula}.`,
    },
  },
};

const de: typeof en = {
  and: "und",
  none: "keine",
  tabs: { name: "Name", molecular: "Summenformel", condensed: "Halbstrukturformel", displayed: "Strukturformel", skeletal: "Skelettformel", analysis: "Analyse" },
  types: {
    alkane: "Alkan",
    cycloalkane: "Cycloalkan",
    alkene: "Alken",
    cycloalkene: "Cycloalken",
    alkyne: "Alkin",
    cycloalkyne: "Cycloalkin",
    enyne: "Alken + Alkin",
    arene: "aromatische Verbindung (Aromat)",
  },
  classes: {
    acid: "Carbonsäure",
    ester: "Ester",
    aldehyde: "Aldehyd",
    ketone: "Keton",
    alcohol: "Alkohol",
    phenol: "Phenol",
    amine: "Amin",
    ether: "Ether",
    halo: "Halogenverbindung",
    nitro: "Nitroverbindung",
    heterocycle: "Heterocyclus",
  },
  series: { "CnH2n+2": "Alkan", CnH2n: "Alken oder Cycloalkan", "CnH2n-2": "Alkin, Dien oder Cycloalken", "CnH2n-6": "Benzol und seine Alkylderivate" },
  families: {
    alkane: "Alkane",
    cycloalkane: "Cycloalkane",
    alkene: "Alkene",
    cycloalkene: "Cycloalkene",
    alkyne: "Alkine",
    cycloalkyne: "Cycloalkine",
    enyne: "Enine (Doppel- und Dreifachbindung)",
    arene: "Aromaten",
    halo: "Halogenverbindungen",
    nitro: "Nitroverbindungen",
    alcohol: "Alkohole",
    phenol: "Phenole",
    ether: "Ether",
    aldehyde: "Aldehyde",
    ketone: "Ketone",
    acid: "Carbonsäuren",
    ester: "Ester",
    amine: "Amine",
    heterocycle: "Heterocyclen (Ringe mit Sauerstoff oder Stickstoff)",
    other: "Weitere mögliche Strukturen (keine schrittweise Benennung)",
  },
  name: {
    principal: {
      title: "Die Hauptgruppe finden",
      rule: "Eine funktionelle Gruppe gibt dem Namen seine Endung. Hat eine Verbindung mehrere Arten von Gruppen, gibt nur die höchste in dieser Reihenfolge die Endung: Carbonsäure, Ester, Aldehyd, Keton, Alkohol, Amin. Die niedrigeren stehen als Vorsilbe im Namen: Oxo (=O), Hydroxy (–OH), Amino (–NH2). Halogenatome, Nitrogruppen und Ethergruppen (Alkoxy) sind immer Vorsilben.",
      groups: {
        ol: ["OH-Gruppe", "OH-Gruppen"],
        amine: ["NH2-Gruppe (Amin)", "Amingruppen"],
        one: ["C=O-Gruppe im Stamm (Keton)", "C=O-Gruppen im Stamm (Keton)"],
        al: ["CHO-Gruppe (Aldehyd)", "CHO-Gruppen (Aldehyd)"],
        oic: ["COOH-Gruppe (Carbonsäure)", "COOH-Gruppen (Carbonsäure)"],
        oate: ["Estergruppe (–COO–)", "Estergruppen (–COO–)"],
        carbaldehyde: ["CHO-Gruppe am Ring (Aldehyd)", "CHO-Gruppen am Ring (Aldehyd)"],
        carboxylic: ["COOH-Gruppe am Ring (Carbonsäure)", "COOH-Gruppen am Ring (Carbonsäure)"],
        carboxylate: ["Estergruppe am Ring", "Estergruppen am Ring"],
      },
      example: (n, group, ending, locants) => `Diese Verbindung hat ${n === 1 ? "eine" : n} ${group}, an C${locants}. Der Name endet auf ${ending}.`,
      ask: "Welche Endung gibt diese Gruppe dem Namen?",
    },
    chain: {
      title: "Die Hauptkette finden",
      rule: "Die Hauptkette ist eine durchgehende Kette von Kohlenstoffatomen. Nimm die Kette mit den meisten Hauptgruppen, dann die mit den meisten Doppel- und Dreifachbindungen, dann die längste. Jede Kohlenstoffgruppe, die nicht zu dieser Kette gehört, ist eine Seitengruppe.",
      example: (n, stem, several) =>
        `Die Hauptkette hat ${n} Kohlenstoffatom${n === 1 ? "" : "e"}. Ihr Stamm heißt „${stem}“.` +
        (several ? " Hier passen mehrere Ketten. Die nächsten Schritte entscheiden zwischen ihnen, oder sie ergeben denselben Namen." : ""),
      ask: "Wie viele Kohlenstoffatome hat die Hauptkette?",
    },
    ring: {
      title: "Den Hauptring finden",
      rule: "Ein Ring aus Kohlenstoffatomen ist eher der Stamm als eine Kette, außer eine Kette trägt mehr Hauptgruppen. Der Name eines Rings beginnt mit „cyclo“.",
      example: (n, stem) => `Der Ring hat ${n} Kohlenstoffatome. Sein Stamm heißt „cyclo${stem}“.`,
      ask: "Wie viele Kohlenstoffatome hat der Hauptring?",
    },
    benzene: {
      title: "Den Hauptring finden",
      rule: "Ein Ring aus sechs Kohlenstoffatomen, in dem sich drei Doppelbindungen mit Einfachbindungen abwechseln, ist ein Benzolring. Er behält seinen eigenen Namen: Benzol. Ein Benzolring mit einer Hauptgruppe hat einen eigenen Namen: Phenol (–OH), Anilin (–NH2), Benzaldehyd (–CHO), Benzoesäure (–COOH).",
      example: (retained) =>
        retained
          ? `Diese Verbindung hat einen Benzolring mit einer Hauptgruppe. Der Stamm hat einen eigenen Namen: ${retained.replace(/^./, (c) => c.toUpperCase())}.`
          : "Diese Verbindung hat einen Benzolring. Der Stamm ist Benzol.",
      ask: "Wie viele Kohlenstoffatome hat ein Benzolring?",
    },
    bicyclo: {
      title: "Das Ringsystem finden",
      rule: "Zwei Ringe, die zwei oder mehr Atome gemeinsam haben, bilden ein bicyclisches System. Die beiden Atome, an denen sich die Ringe treffen, sind die Brückenköpfe. Der Name ist „Bicyclo“, dann in eckigen Klammern die Zahl der Atome auf den drei Wegen zwischen den Brückenköpfen, die größte zuerst, dann der Stamm für alle Ringatome zusammen.",
      example: (sizes, total, stem) => `Die drei Wege zwischen den Brückenköpfen haben ${sizes.join(", ")} Atome, und das System hat zusammen ${total} Atome: „${stem}“.`,
      ask: "Wie viele Kohlenstoffatome hat das Ringsystem zusammen?",
      numbering: "Die Nummerierung beginnt an einem Brückenkopf. Sie läuft über den längsten Weg zum anderen Brückenkopf, über den nächstlängeren Weg zurück und endet mit dem kürzesten Weg. Unter den Möglichkeiten gehen die kleinsten Zahlen zuerst an die Hauptgruppe, dann an die Doppelbindungen, dann an die Seitengruppen.",
    },
    spiro: {
      title: "Das Ringsystem finden",
      rule: "Zwei Ringe, die genau ein Atom gemeinsam haben, bilden eine Spiroverbindung. Der Name ist „Spiro“, dann in eckigen Klammern die Zahl der Atome jedes Rings ohne das gemeinsame Atom, die kleinere zuerst, dann der Stamm für alle Ringatome zusammen.",
      example: (sizes, total, stem) => `Neben dem gemeinsamen Atom haben die Ringe ${sizes.join(" und ")} Atome, und das System hat zusammen ${total} Atome: „${stem}“.`,
      ask: "Wie viele Kohlenstoffatome hat das Ringsystem zusammen?",
      numbering: "Die Nummerierung beginnt im kleineren Ring, an einem Atom neben dem gemeinsamen Atom. Sie läuft um den kleineren Ring, durch das gemeinsame Atom und um den größeren Ring. Unter den Möglichkeiten gehen die kleinsten Zahlen zuerst an die Hauptgruppe, dann an die Doppelbindungen, dann an die Seitengruppen.",
    },
    naphthalene: {
      title: "Das Ringsystem finden",
      rule: "Zwei Benzolringe, die zwei Kohlenstoffatome gemeinsam haben, bilden Naphthalin. Es behält seinen eigenen Namen.",
      example: "Diese Verbindung hat zwei verbundene Benzolringe. Der Stamm ist Naphthalin.",
      ask: "Wie viele Kohlenstoffatome hat Naphthalin?",
      numbering: "Naphthalin hat eine feste Nummerierung: 1 bis 4 um den einen Ring und 5 bis 8 um den anderen, jeweils beginnend neben einem gemeinsamen Atom. Die beiden gemeinsamen Atome heißen 4a und 8a; sie tragen keine Gruppen. Unter den vier Möglichkeiten gehen die kleinsten Zahlen zuerst an die Hauptgruppe, dann an die Seitengruppen.",
    },
    assembly: {
      title: "Die Ringsequenz finden",
      rule: "Zwei gleiche Ringe, die durch eine Einfachbindung verbunden sind, bilden eine Ringsequenz. Ihr Name ist „Bi“ und der Name des Rings, mit den Lokanten der beiden verbundenen Atome: 1,1′-Biphenyl für zwei Benzolringe, 1,1′-Bi(cyclohexan) für zwei Cyclohexanringe.",
      example: (name) => `Diese Verbindung hat zwei gleiche Ringe, die durch eine Bindung verbunden sind. Der Stamm ist ${name}.`,
      ask: "Wie viele Kohlenstoffatome hat die Ringsequenz zusammen?",
      numbering: "Jeder Ring wird von dem Atom aus nummeriert, das ihn mit dem anderen Ring verbindet: 1, 2, 3 … im einen Ring und 1′, 2′, 3′ … („eins Strich“, „zwei Strich“) im anderen. Die kleinsten Zahlen gehen zuerst an die Hauptgruppe, dann an die Seitengruppen. Eine Zahl ohne Strich ist kleiner als dieselbe Zahl mit Strich: 2 < 2′ < 3.",
    },
    hetero: {
      title: "Den Hauptring finden",
      rule: "Ein Ring, der ein anderes Atom als Kohlenstoff enthält, ist ein Heterocyclus. Häufige Heterocyclen haben eigene Namen, zum Beispiel Oxiran, Oxolan, Piperidin, Pyridin und Furan. Ein Heterocyclus ist eher der Stamm als ein Ring nur aus Kohlenstoffatomen.",
      example: (name) => `Dieser Ring heißt ${name}.`,
      ask: "Wie viele Atome hat dieser Ring, Kohlenstoff oder nicht?",
      numbering: "In einem Heterocyclus bekommt das Atom, das kein Kohlenstoff ist, die Nummer 1. Sauerstoff kommt vor Stickstoff. Die Nummerierung läuft dann in die Richtung, die zuerst den anderen solchen Atomen, dann der Hauptgruppe, dann den Seitengruppen die kleinsten Zahlen gibt.",
    },
    numbering: {
      title: (ring) => (ring ? "Den Ring nummerieren" : "Die Hauptkette nummerieren"),
      rule: "Nummeriere die Kohlenstoffatome des Stamms so, dass die kleinsten Zahlen (Lokanten) zuerst an die Hauptgruppe gehen, dann an die Doppel- und Dreifachbindungen, dann an die Seitengruppen. Bleibt es gleich, bekommt die Seitengruppe die kleinere Zahl, die im Alphabet zuerst kommt.",
      labels: { suffix: "Hauptgruppe", multiple: "Doppel- und Dreifachbindungen", groups: "Seitengruppen" },
      example: (items) => `Lokanten bei dieser Nummerierung: ${items.join("; ")}. Vom anderen Ende aus wären die Zahlen größer oder gleich.`,
      ask: { suffix: "Was ist der kleinste Lokant der Hauptgruppe?", multiple: "Was ist der kleinste Lokant einer Doppel- oder Dreifachbindung?", groups: "Was ist der kleinste Lokant einer Seitengruppe?" },
    },
    multiple: {
      title: "Die Doppel- und Dreifachbindungen benennen",
      rule: "Mit nur Einfachbindungen folgt auf den Stamm die Endung -an. Eine Doppelbindung macht daraus -en, eine Dreifachbindung -in. Der Lokant ist die kleinere Zahl der beiden Kohlenstoffatome der Bindung. Zwei Doppelbindungen ergeben -dien, drei ergeben -trien.",
      double: (n, locants, ending) => `Doppelbindung${n === 1 ? "" : "en"} ab C${locants}: „${ending}“.`,
      triple: (n, locants, ending) => `Dreifachbindung${n === 1 ? "" : "en"} ab C${locants}: „${ending}“.`,
      ask: { double: "Welche Endung gibt eine Doppelbindung?", triple: "Welche Endung gibt eine Dreifachbindung?" },
    },
    groups: {
      title: "Die Seitengruppen benennen",
      rule: "Eine Seitengruppe aus Kohlenstoff heißt nach der Zahl ihrer Kohlenstoffatome, mit der Endung -yl: Methyl (1), Ethyl (2), Propyl (3). Ein Halogenatom heißt Fluor, Chlor, Brom oder Iod, und eine NO2-Gruppe heißt Nitro. Eine verzweigte Seitengruppe wird von dem Atom aus nummeriert, das am Stamm hängt, und ihr Name steht in Klammern.",
      item: (name, locant) => `${name} an ${locant === "N" ? "N" : `C${locant}`}`,
      example: (items) => `Seitengruppen hier: ${items.join("; ")}.`,
      ask: (locant) => `Wie heißt die Seitengruppe ${locant === "N" ? "am Stickstoffatom" : `an C${locant}`}?`,
    },
    multipliers: {
      title: "Gleiche Seitengruppen zählen",
      rule: "Gleiche Seitengruppen werden einmal genannt, mit Di- (2), Tri- (3) oder Tetra- (4) davor. Jede Gruppe behält ihren eigenen Lokanten, auch wenn zwei Gruppen am selben Kohlenstoffatom sitzen: 2,2-Dimethyl.",
      item: (n, name, written) => `${n} × ${name}: „${written}“`,
      example: (items) => `Hier: ${items.join("; ")}.`,
      ask: (n) => `Welche Vorsilbe steht für ${n} gleiche Gruppen?`,
    },
    alphabetical: {
      title: "Die Seitengruppen nach dem Alphabet ordnen",
      rule: "Verschiedene Seitengruppen stehen in alphabetischer Reihenfolge. Die Vorsilben Di-, Tri- und Tetra- zählen dabei nicht: Ethyl kommt vor Dimethyl.",
      example: (names) => `Reihenfolge hier: ${names.join(", ")}.`,
      ask: "Welche Seitengruppe wird zuerst geschrieben?",
    },
    stereo: {
      title: "Die Form an der Doppelbindung finden: E oder Z",
      rule: "Die beiden Enden einer Doppelbindung können sich nicht gegeneinander drehen. Trägt jedes Kohlenstoffatom der Doppelbindung zwei verschiedene Gruppen, gibt es zwei Formen der Verbindung. An jedem Kohlenstoffatom hat die Gruppe Vorrang, deren erstes Atom die höhere Ordnungszahl hat. Z = zusammen: Die beiden Gruppen mit Vorrang liegen auf derselben Seite. E = entgegen: Sie liegen auf entgegengesetzten Seiten.",
      item: (from, to, ez) => `An der Doppelbindung C${from}=C${to} liegen die Gruppen mit Vorrang auf ${ez === "Z" ? "derselben Seite: Z" : "entgegengesetzten Seiten: E"}.`,
      ask: (from, to) => `Wo liegen die Gruppen mit Vorrang an der Doppelbindung C${from}=C${to}?`,
      choices: { Z: "Auf derselben Seite (Z)", E: "Auf entgegengesetzten Seiten (E)" },
    },
    ester: {
      title: "Die Gruppe am Sauerstoffatom benennen",
      rule: "Der Name eines Esters hat zwei Teile. Der erste Teil ist die Kohlenstoffgruppe am einfach gebundenen Sauerstoffatom, benannt wie eine Seitengruppe. Der zweite Teil ist der Säureteil mit der Endung -oat. Im Deutschen bilden beide Teile ein Wort: Ethylethanoat.",
      example: (alkyl) => `Die Gruppe am Sauerstoffatom ist ${alkyl}.`,
    },
    assemble: {
      title: "Den Namen zusammensetzen",
      rule: "Schreibe zuerst die Seitengruppen mit ihren Lokanten, dann den Stamm, dann die Endungen. Zahlen werden durch Kommas getrennt, Zahlen und Buchstaben durch Bindestriche. Ein Lokant fällt weg, wenn nur eine Position möglich ist, wie bei Ethen oder Chlormethan. Deutsche Stoffnamen beginnen mit einem Großbuchstaben.",
      example: (name, other) => `Der Name ist ${name}.` + (other ? ` In der anderen Schreibweise heißt die Verbindung ${other}.` : ""),
    },
  },
  molecular: {
    count: {
      title: "Die Atome zählen",
      rule: "Die Summenformel gibt an, wie viele Atome jedes Elements ein Molekül hat. Zähle in einer Skelettformel jede Ecke und jedes Linienende als ein Kohlenstoffatom, und fülle jedes Kohlenstoffatom mit Wasserstoffatomen auf 4 Bindungen auf.",
      example: (counts) => `Dieses Molekül hat ${counts}.`,
      ask: "Wie viele Wasserstoffatome hat das Molekül?",
    },
    write: {
      title: "Die Formel schreiben",
      rule: "Schreibe zuerst Kohlenstoff, dann Wasserstoff, dann die anderen Elemente nach dem Alphabet. Die Zahl der Atome steht tiefgestellt hinter jedem Symbol. Die Zahl 1 wird nicht geschrieben.",
      example: (formula) => `Die Summenformel ist ${formula}.`,
    },
  },
  condensed: {
    atoms: {
      title: "Die Kette Atom für Atom schreiben",
      rule: "Folge der Hauptkette von einem Ende zum anderen. Schreibe jedes Kohlenstoffatom mit seinen Wasserstoffatomen: CH3 am Ende, CH2 in der Kette, CH oder C dort, wo Seitengruppen hängen. Ein Kohlenstoffatom hat 4 Bindungen. Die Zahl seiner Wasserstoffatome ist also 4 minus seine Bindungen zu anderen Atomen.",
      example: (parts) => `Entlang der Kette: ${parts}.`,
      ask: "Wie viele Wasserstoffatome hat ein Kohlenstoffatom mit zwei Einfachbindungen zu anderen Kohlenstoffatomen?",
    },
    groups: {
      title: "Die Seitengruppen einfügen",
      rule: "Eine Seitengruppe steht in Klammern direkt hinter dem Kohlenstoffatom, das sie trägt. Zwei gleiche Gruppen an einem Atom bekommen eine 2 hinter der Klammer. Ein Halogenatom steht direkt hinter den Wasserstoffatomen: CH2Cl.",
      example: (groups) => (groups ? `Seitengruppen hier: ${groups}.` : "Diese Verbindung hat keine Seitengruppen."),
    },
    bonds: {
      title: "Die Bindungen zeigen",
      rule: "Eine Einfachbindung ist ein Strich, und sie darf wegfallen. Eine Doppelbindung schreibt man =, eine Dreifachbindung ≡.",
      example: (line) => `Die Halbstrukturformel ist ${line}.`,
    },
    ring: {
      title: "Ringe haben keine Halbstrukturformel",
      rule: "Eine Halbstrukturformel schreibt die Atome einer Kette in eine Zeile, von einem Ende zum anderen. Ein Ring hat keine Enden. Nimm für einen Ring die Skelettformel oder die Strukturformel.",
      example: "Diese Verbindung enthält einen Ring.",
    },
  },
  displayed: {
    counts: {
      title: "Von den Atomzahlen ausgehen",
      rule: "Eine Strukturformel zeigt jedes Atom und jede Bindung. Die Summenformel sagt, welche Atome die Zeichnung enthalten muss.",
      example: (formula, counts) => `${formula}: ${counts}.`,
    },
    backbone: {
      title: "Das Kohlenstoffgerüst zeichnen",
      rule: "Verbinde zuerst die Kohlenstoffatome. Ein Kohlenstoffatom bildet 4 Bindungen und ein Wasserstoffatom 1 Bindung. Wasserstoffatome sitzen deshalb immer außen.",
      chain: (n, locants) => `Hier: eine Kette aus ${n} Kohlenstoffatom${n === 1 ? "" : "en"}` + (locants ? `, mit Seitengruppen an C${locants}.` : "."),
      ring: (n, locants) => `Hier: ein Ring aus ${n} Kohlenstoffatomen` + (locants ? `, mit Seitengruppen an C${locants}.` : "."),
      assembly: (n, locants) => `Hier: zwei Ringe aus je ${n} Kohlenstoffatomen, durch eine Bindung verbunden` + (locants ? `, mit Seitengruppen an C${locants}.` : "."),
      plain: (n) => `Hier: ${n} Kohlenstoffatom${n === 1 ? "" : "e"}, verbunden wie in der Zeichnung.`,
    },
    others: {
      title: "Mehrfachbindungen und andere Atome einfügen",
      rule: "Zeichne eine Doppelbindung als zwei Striche und eine Dreifachbindung als drei Striche. Füge dann die Atome ein, die weder Kohlenstoff noch Wasserstoff sind, zum Beispiel O oder Cl.",
      example: (double, triple, others) => `Hier: Doppelbindungen: ${double}; Dreifachbindungen: ${triple}; andere Atome: ${others}.`,
    },
    hydrogens: {
      title: "Mit Wasserstoffatomen auffüllen",
      rule: "Gib jedem Kohlenstoffatom so viele Wasserstoffatome, dass es 4 Bindungen hat, und zeichne jede C–H-Bindung. Zähle dann die Atome noch einmal.",
      example: (counts, formula) => `Kontrolle: ${counts}, wie in ${formula}.`,
      ask: "Wie viele Bindungen hat jedes Kohlenstoffatom in der fertigen Zeichnung?",
    },
  },
  skeletal: {
    chain: {
      title: "Die Kohlenstoffatome als Ecken zeichnen",
      rule: "In einer Skelettformel ist die Kohlenstoffkette eine Zickzacklinie. Jede Ecke und jedes Linienende ist ein Kohlenstoffatom. Der Buchstabe C wird nicht geschrieben.",
      example: (n) => `Hier: ${n} Kohlenstoffatom${n === 1 ? "" : "e"}, also zusammen ${n} Ecke${n === 1 ? "" : "n"} und Linienende${n === 1 ? "" : "n"}.`,
      ask: "Wofür steht eine Ecke in einer Skelettformel?",
      choices: ["Für ein Kohlenstoffatom", "Für ein Wasserstoffatom", "Für eine Doppelbindung", "Für eine OH-Gruppe"],
    },
    hydrogens: {
      title: "Die Wasserstoffatome am Kohlenstoff weglassen",
      rule: "Wasserstoffatome, die an Kohlenstoff gebunden sind, werden nicht gezeichnet. Ihre Zahl findest du, indem du jedes Kohlenstoffatom auf 4 Bindungen auffüllst.",
      example: (n) => `Hier: ${n} Wasserstoffatom${n === 1 ? "" : "e"} am Kohlenstoff ${n === 1 ? "ist" : "sind"} nicht gezeichnet.`,
    },
    others: {
      title: "Mehrfachbindungen zeichnen und die anderen Atome schreiben",
      rule: "Eine Doppelbindung besteht aus zwei parallelen Strichen, eine Dreifachbindung aus drei. Andere Atome als Kohlenstoff werden mit ihrem Symbol geschrieben, zusammen mit den Wasserstoffatomen an ihnen: OH.",
    },
  },
  analysis: {
    elements: {
      title: "Die Elemente prüfen",
      rule: "Ein Kohlenwasserstoff enthält nur Kohlenstoff und Wasserstoff. Ist ein Wasserstoffatom durch ein anderes Atom oder eine Gruppe ersetzt, ist die Verbindung ein substituierter Kohlenwasserstoff (ein Derivat).",
      example: (formula, classes) => (classes ? `${formula} enthält andere Atome: ein Derivat (${classes}).` : `${formula} enthält nur C und H: ein Kohlenwasserstoff.`),
    },
    bonds: {
      title: "Doppelbindungen, Dreifachbindungen und Ringe zählen",
      rule: "Nur Einfachbindungen: Alkan. Eine C=C-Doppelbindung: Alken. Eine C≡C-Dreifachbindung: Alkin. Ein Benzolring: aromatische Verbindung (Aromat). Ein Ring aus Kohlenstoffatomen ergibt die Vorsilbe „Cyclo“.",
      example: (double, triple, rings, aromatic, type) =>
        `Hier: C=C-Doppelbindungen: ${double}; C≡C-Dreifachbindungen: ${triple}; Ringe: ${rings}; Benzolringe: ${aromatic}. Kohlenstoffgerüst: ${type}.`,
      ask: "Wie heißt ein Kohlenwasserstoff mit einer C=C-Doppelbindung und ohne Ring?",
    },
    dbe: {
      title: "Die Doppelbindungsäquivalente berechnen",
      rule: "Die Zahl der Doppelbindungsäquivalente zählt Doppelbindungen und Ringe zusammen. Eine Dreifachbindung zählt 2. Sie folgt aus der Formel: (2·C + 2 + N − H − X) / 2. X ist die Zahl der Halogenatome. Eine gesättigte Verbindung ohne Ring hat den Wert 0.",
      example: (calculation, value) => `Hier: ${calculation} = ${value}.`,
    },
    general: {
      title: "Mit der allgemeinen Formel vergleichen",
      rule: "Alkane haben die allgemeine Formel CnH2n+2. Jede Doppelbindung und jeder Ring nimmt 2 Wasserstoffatome weg: CnH2n für Alkene und Cycloalkane, CnH2n−2 für Alkine. Ein Halogenatom zählt hier wie ein Wasserstoffatom.",
      example: (general, meaning) => (general ? `Die Formel passt zu ${general} (${meaning}).` : "Die Formel passt zu keiner dieser Reihen."),
    },
  },
  isomers: {
    title: "Warum gibt es mehrere Strukturen?",
    rule: "Eine Summenformel gibt nur an, wie viele Atome jedes Elements vorhanden sind. Sie sagt nicht, wie die Atome verbunden sind. Dieselben Atome können eine gerade Kette, eine verzweigte Kette oder einen Ring bilden, und eine Doppelbindung oder eine Gruppe kann an verschiedenen Stellen sitzen. Verbindungen mit derselben Summenformel und verschiedenen Strukturen heißen Isomere.",
    example: (formula, groups) => `${formula}: ${groups}.`,
    dbe: (value) =>
      value === 0
        ? "Doppelbindungsäquivalente 0: Jede Struktur hat nur Einfachbindungen und keinen Ring."
        : `Doppelbindungsäquivalente ${value}: Jede Struktur hat zusammen ${value} Doppelbindung${value === 1 ? "" : "en"} oder Ring${value === 1 ? "" : "e"}. Eine Dreifachbindung zählt 2.`,
  },
  fromName: {
    heading: "Vom Namen zur Struktur",
    split: {
      title: "Den Namen in seine Teile zerlegen",
      rule: "Ein Name besteht aus Seitengruppen mit ihren Lokanten, einem Stamm für die Zahl der Kohlenstoffatome, einer Endung für die Bindungen (-an, -en, -in) und, wenn vorhanden, einer Endung für die Hauptgruppe (-ol, -al, -on, -säure, -amin).",
      example: (parts) => `Teile dieses Namens: ${parts}.`,
    },
    parent: {
      title: "Den Stamm zeichnen",
      rule: "Der Stamm gibt die Zahl der Kohlenstoffatome an: Meth 1, Eth 2, Prop 3, But 4, Pent 5, Hex 6, Hept 7, Oct 8, Non 9, Dec 10. „Cyclo“ davor bedeutet, dass die Atome einen Ring bilden.",
      chain: (n) => `Hier: ${n} Kohlenstoffatom${n === 1 ? "" : "e"} in einer Kette.`,
      ring: (n) => `Hier: ${n} Kohlenstoffatome in einem Ring.`,
      rings: (n) => `Hier: ${n} Kohlenstoffatome in zwei Ringen mit gemeinsamen Atomen.`,
      assembly: (n) => `Hier: zwei Ringe aus je ${n} Kohlenstoffatomen, durch eine Bindung verbunden.`,
      benzene: "Hier: ein Benzolring, der 6 Kohlenstoffatome hat.",
    },
    bonds: {
      title: "Die Doppel- und Dreifachbindungen einsetzen",
      rule: "Der Lokant vor -en oder -in ist das Kohlenstoffatom, an dem die Bindung beginnt. Ohne eine solche Endung sind alle Bindungen zwischen den Kohlenstoffatomen Einfachbindungen.",
      none: "Hier: keine Doppel- oder Dreifachbindungen.",
      benzene: "Hier: die drei Doppelbindungen des Benzolrings.",
      biphenyl: "Hier: die drei Doppelbindungen jedes Benzolrings.",
    },
    groups: {
      title: "Die Gruppen anhängen",
      rule: "Jeder Lokant vor einer Seitengruppe oder vor der letzten Endung nennt das Kohlenstoffatom, das die Gruppe trägt. Nennt der Name keinen Lokanten, ist nur eine Position möglich. Die Endungen -al und -säure sitzen immer am Kohlenstoffatom 1.",
      example: (items) => (items ? `Hier: ${items}.` : "Hier: keine Gruppen anzuhängen."),
    },
    hydrogens: {
      title: "Mit Wasserstoffatomen auffüllen",
      rule: "Gib jedem Kohlenstoffatom so viele Wasserstoffatome, dass es 4 Bindungen hat. Zähle alle Atome für die Summenformel.",
      example: (formula) => `Ergebnis: ${formula}.`,
    },
  },
};

export const EXPLAIN: Record<Lang, typeof en> = { en, de };
