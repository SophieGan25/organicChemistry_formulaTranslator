# Chemical Formula Translator: Project Description

> Status: draft for review
> Date: 2026-11-28 (revised after review)

## 1. Summary

The Chemical Formula Translator is a web application. A user gives it a chemical compound in one of these forms:

- **a typed formula**, such as `C4H10`, `CH3CH2CH=CH2` or `CH3-CH(CH3)-CH3`
- **a typed name**, either IUPAC (`2-methylbut-2-ene`) or common (`isobutane`, `toluene`)

The app converts the compound into every format at once, shows the results, and opens an **Explanation panel** that shows step by step how it got each result. For example, it shows how an IUPAC name was built from the structure, or how a structure was rebuilt from a name.

An optional **Hydrocarbon Analysis** view classifies the compound (alkane, alkene, alkyne or aromatic). It also counts the carbons and lists every substituent group with its position.

The main audience is chemistry students (upper secondary school and first-year university) and teachers. The explanations matter as much as the conversion. The app must teach the method, not only give the answer.

---

## 2. Goals and non-goals

### Goals
1. Accept two input types: a typed formula or name, and a structure built in the Structure Builder.
2. Convert between molecular, condensed structural, displayed and skeletal formulas, and IUPAC names.
3. Explain each conversion step by step, in plain language that follows the IUPAC rules.
4. Classify hydrocarbons, count carbons and identify substituents.
5. Keep the UX simple: one input box, one result area, no format selection.

### Non-goals (version 1)
- Reactions, mechanisms or stoichiometry.
- 3D modelling or conformational analysis.
- Full IUPAC coverage of every compound class (see the scope in §6).
- User accounts, saved history or collaboration.
- A native mobile app. The web app will be responsive instead.

---

## 3. Key terms

| Term | Meaning | Example (butane) |
|---|---|---|
| **Molecular formula** | The number of atoms of each element only | `C4H10` |
| **Condensed structural formula** | Atoms in order, with the bonds implied | `CH3CH2CH2CH3` |
| **Displayed formula** | Every atom and every bond drawn, including C–H | full 2D drawing with all H shown |
| **Skeletal formula** | Zig-zag lines. C atoms sit at vertices and ends. H on C is not shown | `/\/` |
| **IUPAC name** | The systematic name | `butane` |
| **Substituent** | A group attached to the parent chain | `methyl`, `chloro`, `hydroxy` |

---

## 4. User experience

### 4.1 Layout (single page)

```
┌─────────────────────────────────────────────────────────────────┐
│  Chemical Formula Translator                        [ EN | DE ] │
├─────────────────────────────────────────────────────────────────┤
│  INPUT                                                          │
│  ┌───────────────────────────────────────────────┐              │
│  │ formula, SMILES or name                       │ [ Convert ]  │
│  └───────────────────────────────────────────────┘              │
│  [ Build structure ]                                            │
├──────────────────────────────┬──────────────────────────────────┤
│  RESULT                      │  EXPLANATION                     │
│  2-methylbut-2-ene           │  [Name][Displayed][Skeletal]…    │
│  [structure image]           │  Step 1: Find the longest chain  │
│  C5H10 · CH3CH=C(CH3)CH3     │          that contains the C=C…  │
│  [Copy] [PNG] [SVG] [Print]  │  Step 2: Number the chain so the │
│                              │          double bond gets the    │
│  HYDROCARBON ANALYSIS        │          lowest locant…          │
│  Type: Alkene                │  Step 3: …                       │
│  Total carbons: 5            │  (each step highlights atoms on  │
│  Parent chain: 4 (but-)      │   the structure image)           │
│  Substituents: 2-methyl      │                                  │
└──────────────────────────────┴──────────────────────────────────┘
```

### 4.2 Input types

There are no input tabs. One **smart input box** takes typed text. A button below it opens the Structure Builder (§4.2.1). There is no picture input.

**Typed text: the app detects the kind**
- Accepts molecular formulas (`C5H10`), condensed formulas (`CH3CH=C(CH3)CH3`), SMILES (`CC=C(C)C`) for advanced users, IUPAC names, and a curated list of common names (`acetylene`, `toluene`, `isobutane`, `neopentane` …).
- Names in German are accepted as well, for example `2-Methylbutan` or `Ethin`.
- The app decides the kind after "Convert": formula, SMILES or name. The user never picks it.
- **No warnings while typing.** The text box shows no live errors, red underlines or popups. The user types freely.
- **Safe corrections happen after "Convert".** The app fixes spacing and the case of unambiguous formulas (`c2h6` becomes `C2H6`, `ch3 ch2 oh` becomes `CH3CH2OH`).
- **Unsafe corrections are only suggested, never applied.** One wrong letter can name a different compound (`propane` / `propene`), and lower case can hide two readings (`co2` = CO2 or Co2, `no` = NO or No, `cs` = CS or Cs). In these cases the app shows "Did you mean …?" with each possible reading as a button, and converts only after the user picks one.
- Above the result, one line shows how the app read the input: "Your input was read as: C2H6 (molecular formula)". If anything was changed, the changes are listed there.
- Only input that cannot be read gives one message, shown after "Convert" and never during typing. Example: "We could not read 'Xx' as an element." The message also offers the Structure Builder as an alternative.
- **Both name styles are accepted as correct.** IUPAC has recommended `but-2-ene` (number directly before the ending) since 1993. The older style `2-butene` is still used in many textbooks and classrooms. The app reads both and never calls the older style a mistake.
- **Name style setting for the output.** A setting next to the language switch chooses how the app writes names: "but-2-ene" (current IUPAC, the default) or "2-butene" (older style). In German these are `But-2-en` and `2-Buten`. The choice is saved in the browser, like the language. The result card shows the other style in small text below the name ("also written: 2-butene").

#### 4.2.1 Structure Builder ("Build structure" button): select, don't draw

Users never draw with the mouse. They build a structure by **choosing options** from buttons, dropdowns and number fields. After every choice, the app redraws a live preview (skeletal or displayed, the user picks which) in the colours from §4.7.

**Building steps:**
1. **Parent:** choose a chain with a length of 1–20 carbons, a ring with 3–8 carbons, or benzene.
2. **Bonds:** each carbon–carbon bond in the chain is listed as "C1–C2", "C2–C3" and so on. The user chooses **single / double / triple** for each one. Every bond starts as single.
3. **Substituents:** choose "Add group". Each group gets one row with two select boxes: **the group** (methyl, ethyl, propyl, isopropyl, tert-butyl, fluoro, chloro, bromo, iodo, nitro, hydroxy …) and **the carbon it is bound to** (C1, C2, …). A group can be removed again with one click. This is the select-box way to enter a branched structure. Typing a condensed formula into the input box stays possible as well.
4. **Hydrogens are added automatically.** Each carbon gets as many H as it needs to make 4 bonds. The user never places H.

**Valence check: invalid choices are disabled, not blocked afterwards.**
- Before the user chooses, every option that would give a carbon more than 4 bonds is shown **disabled**, with the reason next to it. Example: C2 already has a triple bond to C1 and a methyl group, so "double" for C2–C3 is disabled.
- The reason text is: **"A carbon atom can form only 4 bonds. C2 would have 5 bonds with this choice."** It also names the bonds involved, and the affected carbon is highlighted in the preview when the disabled option gets focus or hover.
- Disabled options stay focusable, so keyboard and screen-reader users hear the reason too.
- The same check applies to other atoms (for example, a halogen can form only 1 bond).
- There is no popup. The structure can never reach an invalid state.

**Open decision: builder or drawing editor.** The form-based builder gets slow for long chains (a 20-carbon chain has 19 bond choices), and cannot put a group on a group. An existing open-source drawing editor would remove these limits. The options are compared in §7.2. Decide in phase 0.

### 4.3 Output formats: always all of them

There is no "convert to" selection. Every conversion takes well under a second, so the app always produces every format:
- Molecular formula
- Condensed structural formula
- Displayed formula (as an image)
- Skeletal formula (as an image)
- IUPAC name
- Hydrocarbon analysis (§4.6)

All formats sit together in **one result card** per structure. The Explanation panel has one tab per format (see §4.5), so the user reads only the explanation they want.

### 4.4 Showing every possible translation (isomers)

A molecular formula alone does **not** define one structure. For example, `C4H10` is both butane and 2-methylpropane, and `C5H10` has more than 10 isomers. The app **names and shows every possible translation** to the user. It does not silently pick one. It works as follows:

1. A header states the count: "C4H10 has 2 possible structures".
2. Every possible structural isomer is shown as **one compact row**: a small skeletal drawing and the name. Example: "butane", "2-methylpropane".
3. **One row is open at a time.** Opening a row shows its full result card (§4.3) and its Explanation panel. The other rows stay compact, so 50 isomers stay readable. A second click on the open row closes it again. As built: each row has a small arrow, and the details drop down in a full-width box under the row.
4. Results and explanations are computed **only for the row that is opened**, not for every isomer up front.
5. The Explanation panel first explains *why* there are several answers. Example: "The 4 carbons can form one straight chain (butane) or a 3-carbon chain with a branch (2-methylpropane)."
6. **Order of the rows:** the rows are grouped by type (alkanes, cycloalkanes, alkenes …). Inside each group, straight chains come first, then fewer branches before more branches, then alphabetically. E and Z forms sit next to each other.
7. **Isomers outside the naming scope** (§6), for example bicyclic ones, are shown in a separate collapsed group: "Other possible structures (step-by-step naming not available)". They still have drawings and formulas.
8. **There is no carbon limit.** Isomers are generated live in the browser (§7.2), and generation stops after the first `MAX_ISOMERS` isomers. `MAX_ISOMERS` is a build constant (50), not a per-deploy setting. When generation finished, the header gives the exact count. When it stopped early, the header says "At least 50 possible structures. Here are the first 50." and suggests typing a structural formula or name for an exact answer. The exact total is never computed for large formulas: `C30H62` alone has about 4 billion isomers.
9. Generation also stops after `ISOMER_TIMEOUT_MS` (a build constant, 2000 ms). The app then shows the isomers found so far, with the same "at least" message. Very large formulas give few structures in that time: on a typical PC about 50 for `C20H42`, but often only the straight chain from `C30H62` up. When nothing arrives in time, the app says that there are too many structures to list and suggests a structural formula or a name. Formulas with more than 63 atoms other than hydrogen are declined with a clear message, and so are formulas that no molecule can have (for example `CH5`).

**E and Z forms are separate rows.** Some double bonds give two different compounds with the same bonds. The groups on the two carbons of a C=C bond cannot rotate, so they stay either on the same side or on opposite sides. The app shows both forms as separate rows and always writes out what the letters mean:

| Letter | Full meaning | Shown in the app as |
|---|---|---|
| **Z** | from German *zusammen* = "together": the two higher-priority groups are on the **same side** of the double bond (often called *cis*) | "(Z)-but-2-ene. Z = *zusammen* (together): both CH3 groups are on the same side of the double bond" |
| **E** | from German *entgegen* = "opposite": the two higher-priority groups are on **opposite sides** of the double bond (often called *trans*) | "(E)-but-2-ene. E = *entgegen* (opposite): the CH3 groups are on opposite sides of the double bond" |

The letters never appear alone. Every card, explanation and exported file that shows (E) or (Z) also shows this full meaning. The Explanation panel adds a step that says why this double bond has two forms and how the higher-priority group on each carbon is found. In the Structure Builder, a double bond that can have two forms gets one extra choice: "same side (Z)" or "opposite sides (E)". Typed input without E or Z, such as `but-2-ene`, shows both forms as two rows.

The same rule applies to any other input that can mean more than one thing. For example, an unclear condensed formula or an unclear common name shows all of its possible readings, each one labelled.

Converting a molecular formula to another molecular formula needs no choice. In Hydrocarbon Analysis, the fields that every isomer shares, such as the degree of unsaturation and the possible types, are shown once above the rows.

### 4.5 Explanation panel

The Explanation panel is the core teaching feature. **It has one tab per output format** (Name, Molecular, Condensed, Displayed, Skeletal, Analysis). The Name tab is open by default. Example: the input is `C5H12`. Then:
- the **Displayed** tab explains how the displayed formula was built: how the formula was split into its parts (the carbon backbone, the CH3/CH2/CH groups, and the hydrogens on each carbon), and how every bond was drawn.
- the **Name** tab explains how the name was obtained: the IUPAC naming steps for that structure.

Each tab's steps are generated only when the tab is opened. Explanation sections that come before the formats, such as "why there are several isomers", appear above the tabs, and only when they apply.

**Two layers in every step.** Each step has two layers:
- **General rule:** the method in a form that works for any compound. Example: "Find the longest continuous carbon chain. It is the parent chain. Every carbon group not on this chain is a substituent."
- **In this example:** the same rule applied to the user's compound, with the reason. Example: "The longest chain here has 4 carbons (C1–C4), so the parent is *butane*. The CH3 on C2 is not part of that chain, so it is a substituent: a 1-carbon branch is called **methyl**."

Each step also has:
- a short title ("Identify the parent chain")
- the IUPAC rule it applies, as a short rule reference
- **highlighted atoms or bonds** on the structure image for the "In this example" part, for example the parent chain in one colour and the methyl in another

A "General steps only" toggle hides the example layer. The user can then read the method as a checklist to use on paper.

**Step-by-step reveal and "Try it first" mode.** Research on worked examples shows that learners often read finished solutions passively, and that they learn more when they first try to explain a step themselves.
- By default the panel shows the steps **one at a time**. A "Next step" button reveals the next one, and "Show all steps" reveals everything at once.
- An optional **"Try it first"** switch turns each step into a short question before the answer is shown. The general rule stays visible, and the "In this example" part is hidden behind the question. Examples: "Which chain is the parent chain? Select its carbons." or "What is this group on C2 called?" with a few choices.
- After the user answers, the app shows the "In this example" part and says whether the answer was right, with the reason. A "Show answer" button always skips the question. Nothing is scored or saved.
- The switch is off by default, so users who only want the result are not slowed down.

**Molecular formula → displayed formula** (example steps):
1. Read the atom counts from the formula (C5H12 = 5 C and 12 H).
2. Decide the carbon backbone. Each carbon makes 4 bonds, and each hydrogen makes 1. *In this example:* 2-methylbutane has a 4-carbon chain with a branch on C2.
3. Split the molecule into groups: CH3, CH2, CH and C. *In this example:* CH3–CH(CH3)–CH2–CH3. Then explain why each carbon has that many hydrogens: 4 bonds minus its C–C bonds.
4. Draw every bond, including every C–H bond. Check that the count is 5 C and 12 H.

**Structure → IUPAC name** (example steps):
1. Identify the principal characteristic group, if any (this decides the suffix).
2. Find the parent chain or ring. It is the longest chain that contains the most multiple bonds, or the aromatic ring.
3. Number the chain so the lowest locants go first to the principal group, then to multiple bonds, then to substituents.
4. Identify and name each substituent (methyl, ethyl, chloro, bromo …).
5. Group identical substituents with di-, tri- and tetra- prefixes.
6. Order the substituents alphabetically, ignoring di-, tri- etc.
7. Add locants, the parent name, the unsaturation infix (-an-, -en-, -yn-) and the suffix.
8. Show the final name, with each part colour-linked to its part of the structure.

**IUPAC name → structure** (example steps):
1. Split the name into prefix, parent, unsaturation and suffix parts. For example, `2-methyl | but | -2-ene`.
2. Draw the parent chain with the right number of carbons ("but" = 4).
3. Place the multiple bonds at their locants.
4. Attach the substituents at their locants.
5. Fill the remaining valences with hydrogen.
6. Derive the molecular formula by counting atoms.

**Any structure → molecular formula**: count each element, and show the count per atom type.

**Structure → condensed, displayed or skeletal**: explain the drawing rules of the target format. For example: "In skeletal formulas each vertex is a carbon; hydrogens on carbon are not drawn."

### 4.6 Hydrocarbon Analysis (optional toggle)

This view is available for any input that resolves to one structure.

| Field | Content |
|---|---|
| **Hydrocarbon type** | Alkane, cycloalkane, alkene, cycloalkene, alkyne, aromatic (arene), or a combined type ("alkene + alkyne"). If heteroatom groups are present: "substituted hydrocarbon / derivative" |
| **Saturation** | Saturated or unsaturated. Degree of unsaturation (DBE) with its calculation shown |
| **Bond inventory** | Number of C=C, number of C≡C, number of aromatic rings |
| **Carbon count** | Total carbons. Parent chain length with its prefix (meth-, eth-, prop-, but-, pent- …) |
| **Substituents** | A table with these columns: group name, formula, locant, count. Examples: `methyl, –CH3, 2, ×1`; `chloro, –Cl, 3, ×2` |
| **General formula check** | For example, "Matches CnH2n (alkene or cycloalkane)" |

The analysis also has its own short explanation of *why* the compound was classified that way. Example: "Contains one C=C double bond and no C≡C, so it is an alkene."

### 4.7 Colours in formulas and pictures

The structure has two colour roles, and they are used **in every output**:

| Part | Colour | Fallback for colour-blind users and black-and-white print |
|---|---|---|
| **Parent / main carbon chain** (or the parent ring) | Blue `#0072B2` | Bold |
| **Substituent groups** (every atom of the group, for example all of –CH2CH3 or –Cl) | Orange `#E69F00` | Normal weight + dashed underline in text, dashed outline in pictures |

These two colours come from the Okabe–Ito palette, which stays clear for the common types of colour blindness. Colour is never the only cue: bold and underline carry the same meaning, and a small legend sits under every result ("blue = main chain, orange = substituent").

**Colour-blind-safe colours only, across the whole app.** Every colour in the app comes from the Okabe–Ito palette. That includes the UI, messages, buttons, the valence reasons and the "Try it first" right/wrong feedback. The app never uses red and green together. "Right" and "wrong" are shown with an icon and a word (✓ Right / ✗ Not quite) and with blue/orange, never with green/red.

| Use | Colour |
|---|---|
| Main chain, links, primary buttons | Blue `#0072B2` |
| Substituents, warnings (valence reasons) | Orange `#E69F00` |
| Text | Black `#000000` / dark grey `#333333` |
| Spare colour (e.g. a third role later) | Sky blue `#56B4E9` or bluish green `#009E73`, never next to orange-red |

The step being explained gets a thicker line or a glow, not an extra colour. Phase 0 checks every screen with a colour-blindness simulator (protanopia, deuteranopia, tritanopia).

**Where the colours are applied:**
- **Skeletal and displayed formula pictures:** atoms and bonds are coloured by role. Hydrogens in a displayed formula take the colour of the carbon they belong to.
- **Condensed formula text:** in `CH3–CH(CH3)–CH2–CH3`, the four chain groups `CH3–CH–CH2–CH3` are blue and the branch `(CH3)` is orange.
- **IUPAC name:** the name parts are coloured the same way. In `2-methylbut-2-ene`, `2-methyl` is orange and `but-2-ene` is blue. This shows directly which part of the name describes which part of the structure.
- **Explanation panel:** the "In this example" highlights use the same two colours. The step being explained has an extra highlight, such as a glow or a thicker line.
- **Structure Builder preview and every exported file** (§4.9) use the same colours.

When several chains have the same length, the colouring follows the parent chain the IUPAC rules choose.

**As built (first UI).** In drawings the two colours are light bands behind the bonds (blue at 30%, orange at 50%), and the bond lines stay dark. Orange text would have a contrast of only 2.3:1 on white, so the side-group part of a name uses the same orange darkened to `#8F5E00` (5.6:1) with an orange dashed underline. Every element label is dark: RDKit's default red and green labels are switched off. The displayed formula and the condensed formula use the same two colours: each hydrogen has the band of the atom it is bound to, and the condensed text is coloured like the name (main chain bold blue, side groups dark orange).

### 4.8 Language: English and German

- A **EN | DE** switch in the header changes the language of the **whole app** at once. No page reload is needed, and the current results stay on screen.
- The switch translates:
  - every UI text, button, message and reason text (including the valence reasons)
  - every explanation step, both the general rule and the example part
  - **compound names, which follow German nomenclature in German.** Examples: `ethyne` becomes `Ethin`, `benzene` becomes `Benzol`, `2-methylbutane` becomes `2-Methylbutan`, `but-2-ene` becomes `But-2-en`. German names start with a capital letter.
  - substituent names (`chloro` becomes `Chlor`) and hydrocarbon types (`alkene` becomes `Alken`, `aromatic` becomes `Aromat`)
  - exported files (§4.9)
- Input works in both languages, whatever the current UI language is.
- **No accounts.** The chosen language is saved only in the user's own browser (`localStorage`). On the first visit, the app uses the browser language: German for `de-*`, otherwise English.
- Each text exists as a key in two translation files (`en.json` and `de.json`). The explanation templates are kept in the same way. This lets a third language be added later without code changes.
- **Names are rendered, not translated.** The namer never outputs a finished English string. It outputs a **structured name**: a list of parts, each with its role (locants, multiplier such as di-, substituent, parent stem, unsaturation infix, suffix, E/Z descriptor) and the atoms it describes. A small renderer per language turns the parts into text: English (`2-methylbut-2-ene`) or German (`2-Methylbut-2-en`). The same parts drive the name style setting (`but-2-ene` / `2-butene`) and the colouring of name parts (§4.7). Name input works the other way round: a parser per language turns the name into the same parts, and the parts become the structure (§7.2).

### 4.9 Saving and exporting results

Every result card has three buttons. There is no export dialog.

| Button | What the user gets |
|---|---|
| **PNG** | One picture: the structure drawing, the name, the formulas and the colour legend |
| **SVG** | The same as a vector picture, for worksheets and slides |
| **Print / PDF** | The browser's print dialog with a print layout: result card, Hydrocarbon Analysis and the full explanation (general rule and example part of every step). "Save as PDF" in that dialog gives the PDF |

- JPEG is not offered. It blurs thin lines and letters in drawings. DOCX is not offered in v1 (see §12).
- Every file is in the current UI language and keeps the colour scheme from §4.7.
- File names follow this pattern: `2-methylbut-2-ene_2026-11-27.png`.
- All files are made **in the browser** from the SVG it already shows. Nothing is sent to or stored on a server.

### 4.10 Privacy and data protection

The app is designed to collect as little data as possible:
- **No accounts, no cookies, no tracking or analytics tools,** and no third-party fonts or scripts loaded from other servers.
- **Browser storage:** the app saves only three settings in the user's own browser (`localStorage`): the language (`lang`), the name style (`nameStyle`) and the "Try it first" switch (`tryFirst`). The app only reads them back to show the user's chosen settings. Under § 25 (2) No. 2 TDDDG this storage is needed for a function the user asked for, so no consent banner is shown. German data protection authorities advise against asking for consent in such cases.
- **No input ever leaves the browser.** Everything runs in the browser (§7.1): parsing, naming, isomers, drawing and exports. There is no app server, no API and no app logs.
- **The static host** delivers the files and may log visitor IP addresses for its own security (GitHub Pages does). The app owner has no access to those logs. The privacy notice names the host and says so.
- **Privacy notice page:** a short page in English and German, linked in the footer, explains all of the points above. If the app is hosted by a school, its data protection officer should review the page.

### 4.11 Abuse protection

There is no app server, so there is nothing to overload and no rate limits are needed. Isomer generation runs on the visitor's own device and is bounded by `MAX_ISOMERS` and `ISOMER_TIMEOUT_MS` (§4.4), so a large formula cannot freeze the page.

---

## 5. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| F1 | Parse molecular formulas, condensed formulas and SMILES, with clear errors | Must |
| F2 | Parse IUPAC names (in scope, see §6) and common names from a curated list | Must |
| F5 | Generate molecular and condensed formulas | Must |
| F6 | Render displayed and skeletal formulas as SVG, with PNG download | Must |
| F7 | Generate IUPAC names for in-scope compounds | Must |
| F8 | Generate a step-by-step explanation for every output format (one tab each), with a general rule and an example-specific reason in every step, plus atom highlighting | Must |
| F8a | One smart input box: detect formula, SMILES or name automatically. No input tabs and no format selection | Must |
| F9 | Hydrocarbon analysis: type, carbon count, substituents, DBE | Must |
| F10 | Show every possible translation (isomer) of an ambiguous input as a compact row. Compute results and explanations only for the opened row. No carbon limit: show at most `MAX_ISOMERS` (50) rows, with "at least 50" when generation stopped early | Must |
| F12 | Show no warnings while typing. After "Convert", apply only safe corrections (spacing, case of unambiguous formulas). Offer "Did you mean …?" for typing mistakes and ambiguous case. Show how the input was read | Must |
| F12a | Accept both name styles (`but-2-ene` and `2-butene`) as correct. A setting chooses the style of the output | Must |
| F14 | Download a result as PNG or SVG, and print it (or save it as PDF through the browser) with the full explanation. All made in the browser | Must |
| F15 | Structure Builder with selectable options only (chain or ring, bond type per bond, substituents as group + carbon select boxes). No free-hand drawing | Must |
| F16 | Valence check in the builder ("A carbon atom can form only 4 bonds"): options that would break it are disabled, with the reason shown | Must |
| F17 | Colour the main chain and the substituents differently in pictures, formula text, names, explanations and exports | Must |
| F18 | EN/DE switch for the whole app, including names, explanations and exports. Names are rendered per language from a structured name. Stored in the browser. No accounts | Must |
| F19 | Show E and Z forms of double bonds as separate results, always with the full meaning of the letters written out | Must |
| F20 | Reveal explanation steps one at a time, with an optional "Try it first" mode that asks a question before each answer | Should |

### Non-functional requirements
- **Response time:** text conversions under 1 s at p95 on a typical school laptop. Isomer lists within `ISOMER_TIMEOUT_MS` (2 s). First page load under 5 s on a school network, with later visits served from the browser cache.
- **Accessibility:** meets **WCAG 2.2 level AA** (Web Content Accessibility Guidelines, the international standard; 2.2 is the current version from 2023). In particular:
  - Every structure image has a text alternative, which is its name plus its formula.
  - The whole UI, including the Structure Builder, works by keyboard only.
  - Colour is never the only way meaning is shown, and only colour-blind-safe colours are used (§4.7).
  - Every button and clickable target is at least 24×24 pixels (WCAG 2.2, 2.5.8).
  - Every action works without dragging (2.5.7).
  - A focused element is never hidden behind a sticky header or popup (2.4.11).
  - Help and the language switch are in the same place on every view (3.2.6).
  - Text contrast is at least 4.5:1 for text.
- **Correctness:** an automated test suite of at least 300 known compounds, each with its name, SMILES and formulas (see §9).
- **Privacy and data protection** (§4.10): no accounts, no cookies, no tracking. No input ever leaves the browser.
- **Abuse protection** (§4.11): no app server. Isomer generation is bounded by count and time.

---

## 6. Chemistry scope

Version 1 is limited on purpose. IUPAC naming is large, and step-by-step explanations need rules the app knows exactly.

**In scope (v1)**
- Alkanes: straight-chain, branched and cyclo.
- Alkenes and alkynes, including several multiple bonds (dienes, enynes).
- E/Z forms of C=C double bonds (same side / opposite sides), see §4.4.
- Aromatic hydrocarbons: benzene with side groups. For two side groups, ortho/meta/para is shown next to the numeric locants.
- Side groups: alkyl groups (also branched), ring groups (cyclohexyl, phenyl), groups with a double or triple bond (ethenyl), halogens (fluoro, chloro, bromo, iodo), nitro.
- Alcohols (-ol), including phenol and several -OH groups.
- Since phase 5: ethers (alkoxy), aldehydes (-al, -carbaldehyde), ketones (-one), carboxylic acids (-oic acid, -carboxylic acid), esters (two-word names), amines (-amine, N-locants), "ylidene" side groups, E/Z inside a side group, two-ring systems (bicyclo, spiro, naphthalene), 20 rings with oxygen or nitrogen that have a name of their own, and chains up to 99 carbons.

**Naming rules chosen.** IUPAC editions and school teaching differ in a few places. These choices are fixed for v1:

| Question | Rule in the app | Example | Not used |
|---|---|---|---|
| Branched side group | It is named like a small chain, numbered from the point of attachment | `4-(1-methylethyl)heptane` | `isopropyl`, `propan-2-yl` |
| Benzene with side groups | Systematic name | `methylbenzene` | `toluene` |
| Parent chain | The chain with the most double and triple bonds, then the longest | `2-ethylbut-1-ene` | Length first (IUPAC 2013): `3-methylidenepentane` |
| Ring or chain | The ring is the parent, unless the chain carries more principal groups | `hexylcyclopropane`, `2-cyclohexylethan-1-ol` | `1-cyclopropylhexane` |
| Several kinds of groups | One kind gives the ending, in this order: carboxylic acid, ester, amide, nitrile, aldehyde, ketone, alcohol, amine. The others are prefixes: cyano, oxo, hydroxy, amino | `4-hydroxypentan-2-one`, `3-oxobutanoic acid` | |
| Acids, aldehydes, ketones | Systematic names | `ethanoic acid`, `propan-2-one` | `acetic acid`, `acetone` (read as input only) |
| Esters | Two words in English, one word in German | `ethyl ethanoate`, `Ethylethanoat` | `Essigsäureethylester` |
| Benzene with one principal group | The name of its own | `phenol`, `aniline`, `benzaldehyde`, `benzoic acid`, `benzamide`, `benzonitrile` | `benzenamine` |
| Rings with oxygen or nitrogen | The name of its own, from a table of 20 rings | `oxolane`, `pyridine`, `1H-pyrrole` | `tetrahydrofuran` (read as input only) |
| Two rings that share atoms | von Baeyer and spiro names, also for fused rings | `bicyclo[4.4.0]decane` | `decahydronaphthalene` |
| Locants | Left out where only one position is possible | `chloroethane`, `cyclohexene`, `hexachloroethane` | `1-chloroethane` |
| Propene | With locant | `prop-1-ene` | `propene` |

Common names that are not used for output (`toluene`, `isobutane` …) stay valid as input, through the common-name dictionary (§7.2).

**Phase 5: the classes added last.** The table shows what was planned and what is built. A structure the namer still declines is shown with drawings and formulas, and the explanation says clearly: "Step-by-step naming isn't available for this compound class yet."

| Class | Example | Status |
|---|---|---|
| Ethers | methoxyethane `CCOC` | **Built.** Not built: a ring as part of a long branched alkoxy group |
| Aldehydes and ketones | ethanal `CC=O`, propan-2-one `CC(C)=O` | **Built**, with "oxo" for the lower-ranking group |
| Carboxylic acids and esters | ethanoic acid `CC(=O)O`, ethyl ethanoate `CCOC(C)=O` | **Built.** Not built: more than one ester group, an acid group off the parent ("carboxy"), anhydrides, acid halides |
| Amines | methanamine `CN` | **Built**, with "amino", substituted amino groups (methylamino, dimethylamino) and N-locants. Not built: N-groups on a diamine |
| Amides and nitriles | ethanamide `CC(N)=O`, N-(4-hydroxyphenyl)ethanamide `CC(=O)Nc1ccc(O)cc1`, benzonitrile `N#Cc1ccccc1` | **Built** (2026-12-15), with N-locants and "cyano". Not built: N-groups on a diamide, imides, ureas, carbamates, cyanamides, imines, oximes |
| Double bond between the parent and a side group | methylidenecyclohexane `C=C1CCCCC1` | **Built.** Not built: E/Z at such a double bond |
| E/Z inside a side group | [(1E)-prop-1-enyl]benzene `C/C=C/c1ccccc1` | **Built** |
| Two equal rings bonded to each other | 1,1′-biphenyl `c1ccccc1-c1ccccc1`, 1,1′-bi(cyclohexane) | **Built** for two equal benzene rings or two equal saturated rings, with primed locants (4,4′-dichloro-1,1′-biphenyl) and, on biphenyl, a principal group in brackets ([1,1′-biphenyl]-4-ol). Not built: three or more rings (terphenyl), rings with a double bond, a principal group on bi(cycloalkanes), another ring next to the assembly, an assembly as a side group (biphenyl-4-yl) |
| Fused, bridged and spiro rings | naphthalene `c1ccc2ccccc2c1`, spiro[2.2]pentane `C1CC12CC2` | **Built** for two rings: bicyclo, spiro, naphthalene. Not built: three or more rings, a benzene ring fused to another ring (indane, tetralin), a double bond between two bridgeheads, a two-ring system as a side group |
| Rings with atoms other than carbon | oxirane `C1CO1`, pyridine `c1ccncc1` | **Built** for 20 single rings with O or N, saturated or aromatic. Not built: rings with one double bond (dihydrofuran), sulfur, such a ring as a side group or fused to another ring |
| Chains and rings above 20 carbons | henicosane | **Built** up to 99 carbons |

Every added class also needs its German words, its part of the name parsers, its explanation steps, reference compounds, and the OPSIN check.

**Out of scope**
- R/S stereochemistry (mirror-image forms of a carbon with four different groups). Such compounds are still named, with a note: "mirror-image forms (R/S) are not shown."
- Inorganic compounds, ions, salts and coordination complexes.

---

## 7. Architecture

### 7.1 Overview

```
 Browser (React SPA, static files, no app server)
   ├─ RDKit.js (WebAssembly): structure model, SMILES, formulas, SVG drawing, highlights
   ├─ input parsers (molecular, condensed, SMILES) + common-name dictionary
   ├─ name parsers (EN, DE) → structured name → structure
   ├─ rule-based IUPAC namer + step recorder → structured name
   ├─ name renderers (EN, DE)
   ├─ Surge (WebAssembly, in a Web Worker): molecular formula → first 50 isomers
   ├─ hydrocarbon analyser, Structure Builder
   └─ PNG / SVG / print export

 CI only (never shipped): OPSIN JAR for round-trip checks of the namer and the name parsers
```

Internally, every input becomes **one canonical structure object** (an RDKit.js molecule). Every output is then generated from that object. This gives N parsers + M generators instead of N×M converters.

**Why everything runs in the browser.** RDKit.js is the official WebAssembly build of RDKit, the same toolkit as in Python. It parses SMILES and molfiles, gives formulas, draws SVG with per-atom and per-bond highlight colours, and checks valence. Its JSON output (`get_json`) lists every atom (element, implicit hydrogens) and bond (atom pair, bond order, stereo), and its RDKit extension adds ring membership (`atomRings`), aromaticity (`aromaticAtoms`, `aromaticBonds`) and CIP ranks and codes (`cipRanks`, `cipCodes`) for E/Z. That is everything the namer needs to walk the structure. Surge is portable C, so it compiles to WebAssembly too. Names are read by our own parser, which shares its grammar with the namer. The result is a set of static files: no server to run, nothing to overload, it works offline once loaded, and no input ever leaves the device.

### 7.2 Components and technology choices

| Concern | Choice | Why |
|---|---|---|
| Structure model, SMILES, formula, rendering | **RDKit.js** (`@rdkit/rdkit`, WebAssembly, BSD licence) | The official JavaScript build of RDKit, the industry standard. It does molecular formulas, 2D layout, SVG drawing, explicit-H displayed formulas and atom highlighting |
| Structure → IUPAC name | **Custom rule-based namer** in TypeScript (in scope per §6), working on the RDKit.js JSON graph | No reliable open-source structure-to-name tool exists. Also, the Explanation panel needs to know *which rule* was applied at each step, and a black-box namer cannot give that. The namer records each decision as it goes, and those records become the explanation steps. It outputs a **structured name** (§4.8), not a string |
| Name → structure | **Own name parsers** in TypeScript, one for English and one for German. Each turns a name into the same structured name the namer produces, and a small builder turns that into a structure | OPSIN has no browser version, and a server only for names is not worth running. The v1 scope (§6) is small, so the grammar is small: locants, multipliers (di-, tri- …), substituent prefixes, parent stems (meth- … icos-, cyclo-, benzene), unsaturation (-an-, -en-, -yn- with locants), suffix (-e, -ol), E/Z, and both name styles (`but-2-ene` / `2-butene`). The parser shares its tables with the renderers, so every name the app writes, it can also read. Common names come from the dictionary |
| Name verification | **OPSIN** (Java, MIT licence) as a pinned JAR **in CI only**. Round trip: our name → OPSIN → structure must match the input, and our parser's structure must match OPSIN's for every name it reads | Catches namer and parser bugs automatically. Java never ships in the app |
| Isomer enumeration | **Surge** 2.0 (C, Apache-2.0 licence) with nauty, compiled to **WebAssembly** with Emscripten at build time, and run in a **Web Worker**. The worker runs Surge as `-S -R -d<n> <formula>` and posts each SMILES line to the page. Generation stops itself after `MAX_ISOMERS` (50) isomers or `ISOMER_TIMEOUT_MS`, and the page also ends the worker (`worker.terminate()`) shortly after that time, as a hard stop. It runs in **two stages**: `-d2` (unbranched chains and rings), then `-d4` (everything), removing duplicates, until 50 isomers are found | Surge is very fast and well tested, so no custom generator is written. Generating ahead of time cannot work without a carbon limit, because the counts explode. A Web Worker keeps the page responsive, and terminating it stops Surge at once. The stages are needed because Surge outputs the most branched isomers first (see §11) |
| E/Z forms of isomers | Small TypeScript step after Surge: for every non-ring C=C whose two carbons each carry two different groups (RDKit.js canonical ranks), write both forms as SMILES (`/` and `\`). Then cut to 50 again | Surge outputs constitution only. This is a few lines on top of RDKit.js, so no extra library |
| Structure Builder | **Custom React component** (form-based). See the open decision below | Users select options and never draw. The builder's state (chain, bond orders, substituents as group + carbon) becomes SMILES. The valence check runs in the browser, so invalid options are disabled before the user picks them |
| Common names | A curated JSON dictionary mapping common name → SMILES, about 200 entries, with English and German names | Simple and reviewable |
| German names | **Per-language renderers** of the namer's structured name (§4.8), and the German name parser above | Output names are rendered in German directly, never translated from an English string |
| UI translation | **react-i18next** + `en.json` / `de.json` | A standard library. The language switches without a reload. **As built:** typed dictionaries with no library: `src/text.tsx` for the UI and `src/chem/explain/texts.ts` for the explanation steps. The German object has the type of the English one, so a missing text does not compile, and a third language is one more object. There are no JSON files |
| Colouring | RDKit.js highlight colours per atom and bond. A role map (chain or substituent) comes from the namer's parent-chain step | The namer already knows the parent chain, so the colour roles cost no extra work |
| Export | SVG from RDKit.js, PNG through an HTML `canvas`, PDF through the browser's print dialog and a print stylesheet | No server code |
| Frontend | React + TypeScript + Vite, tests with Vitest | A standard stack. The build output is static files |
| Styling | **Tailwind CSS** (build-time), and the typeface **IBM Plex Sans**, served from the app's own files | Design tokens for colour, type and spacing sit in one file (`src/index.css`). The typeface keeps `I` and `l` apart, so `Cl` does not read as `CI`, and it draws a plain zero. No font is loaded from another server (§4.10) |
| Hosting | Any static host. Recommended: GitHub Pages (§12) | No server to run |

**Open decision: drawing editor instead of the form-based builder.** If phase 0 shows the form builder is too limited (§4.2.1), these open-source editors run fully in the browser:

| Editor | Licence | Notes |
|---|---|---|
| **Ketcher** (EPAM) | Apache-2.0 | Full editor, React component (`ketcher-react`). Its standalone mode runs in the browser with WebAssembly, so no Indigo server is needed. Large bundle |
| **JSME** | BSD | Small and simple, works on touch devices (iPad, Android). Widely used on teaching websites. Not a React component, so it needs a thin wrapper |
| **OpenChemLib JS** (`openchemlib`) | BSD-3-Clause | Toolkit with its own structure editor in the full build, and SVG drawing. React components exist in `react-ocl`. A second toolkit next to RDKit.js |
| **Kekule.js** | MIT | Pure JavaScript toolkit with an editor widget (Composer) and a React wrapper project. Smaller community |

Recommendation: keep the form builder for v1, because it fits the "select, don't draw" teaching idea. If an editor is needed, try **JSME** first (small, touch-friendly, made for teaching), and **Ketcher** second (most complete). Every editor exports a molfile or SMILES, so it plugs into the same RDKit.js structure model.

### 7.3 API

There is no API. Everything runs in the browser.

### 7.4 Twelve-factor compliance

The app is now a static site with no server processes. The factors that still apply:

| Factor | How it is applied |
|---|---|
| I. Codebase | One git repo, deployed to preview and production builds of the static site |
| II. Dependencies | `package-lock.json`, including `@rdkit/rdkit`. Surge and nauty are pinned to exact versions and compiled to WebAssembly during the build, not taken from the host. The OPSIN JAR for CI is pinned by version and checksum |
| III. Config | The app has no per-deploy config: no URLs, no secrets. `MAX_ISOMERS` and `ISOMER_TIMEOUT_MS` are build constants, because they are part of how the app works, not of a deploy |
| V. Build/release/run | A CI pipeline builds the static bundle (including the Surge WebAssembly file) once per commit, tagged with the git SHA, and publishes that same bundle. Rolling back means publishing an earlier bundle |
| VI. Processes | No server processes. Settings live in the visitor's browser |
| X. Dev/prod parity | Dev runs the same bundle with `vite preview`. The same WebAssembly files are used everywhere |
| XI. Logs | The app writes no logs. The static host's access logs are outside the app (§4.10) |
| XII. Admin processes | One-off tasks are npm scripts in the same repo, for example `npm run build:surge` or `npm run test:reference` |

Factors IV (backing services), VII (port binding), VIII (concurrency) and IX (disposability) have nothing to apply to, because there is no server.

---

## 8. Proposed repository layout

```
chem-formula-translator/
├─ frontend/                React + TS + Vite, all chemistry in the browser
│  ├─ src/components/ (InputBox, StructureBuilder, ResultCard, ExplanationTabs,
│  │                   AnalysisCard, IsomerList, LanguageSwitch, ColourLegend)
│  ├─ src/chem/
│  │  ├─ parsers/           molecular, condensed, SMILES, common names, input detection
│  │  ├─ generators/        molecular, condensed, displayed/skeletal SVG (RDKit.js)
│  │  ├─ naming/            rule-based IUPAC namer + step recorder → structured name
│  │  ├─ names/             EN and DE name renderers and name parsers
│  │  ├─ isomers/           Surge Web Worker, staged runs, E/Z step
│  │  ├─ analysis/          hydrocarbon classifier, substituent finder, DBE
│  │  └─ export/            PNG, SVG, print stylesheet
│  ├─ src/locales/ (en.json, de.json, explanation templates)
│  ├─ data/common_names.json
│  ├─ wasm/surge/           build script for Surge + nauty → WebAssembly (Emscripten)
│  └─ tests/reference_compounds.csv
└─ PROJECT.md
```

---

## 9. Testing strategy

- **Reference set:** about 300 curated compounds across all in-scope classes. Each row has the IUPAC name, SMILES, molecular formula, condensed formula, the expected hydrocarbon type and the expected substituents. This CSV drives most tests.
- **Round-trip tests:** name → structure → name and SMILES → name → SMILES must be stable.
- **Namer vs OPSIN cross-check (CI only):** every generated name must parse back, through OPSIN, to the same structure. Every name our own parser reads must give the same structure as OPSIN. OPSIN runs as a pinned JAR in the test job, never in the app.
- **Explanation tests:** snapshot tests of the step lists for about 30 textbook examples, reviewed by a chemistry teacher.
- **Likely structures first (2026-12-15):** for a formula with oxygen or nitrogen, `isomers/likely.ts` fills the list before Surge runs: known compounds, then benzene derivatives or carbon chains with the usual groups. `C8H9NO2` starts with paracetamol. Surge writes no nitro compounds, so they are derived from its nitrites.
- **Isomers:** small formulas give the exact, complete list (`C4H10` gives 2, `complete: true`). A large formula (`C30H62`) answers within `ISOMER_TIMEOUT_MS` with 50 isomers and `complete: false`. The Surge worker is always ended after the answer. The straight chain is always among the results.
- **E/Z:** reference compounds with both forms. Typed input without E or Z must give both rows. Every place that shows (E) or (Z) must also show the full meaning.
- **Name styles:** `but-2-ene` and `2-butene` (and `But-2-en` / `2-Buten`) must give the same structure, and the output must follow the chosen style.
- **German names:** the reference set has an extra German name column. The German renderer must give that name on every row, and the German parser must give back the same structure.
- **Valence check:** unit tests for every way to exceed 4 bonds in the builder (bond change, added substituent, ring closure). Each must show the option as disabled, with the reason.
- **Input correction:** a table of messy inputs and their expected readings. Safe ones are corrected (`c2h6`, `ch3 ch3`). Unsafe ones must give "Did you mean …?" and never convert on their own (`propne`, which could be propane or propene; `co2`; `no`; `cs`).
- **Condensed parser:** a table of condensed formulas and their expected SMILES, including ambiguous ones, which must show every reading.
- **Export:** PNG and SVG open without errors and are checked by size and type. The print layout is checked in Playwright (explanation steps present).
- **Frontend:** component tests, plus Playwright end-to-end tests for the input box (formula, SMILES, name), the builder, the isomer list, the language switch and the export buttons.
- **Accessibility:** automated WCAG 2.2 checks with axe in CI, plus colour-blindness simulation of every screen.

---

## 10. Milestones

| Phase | Deliverable |
|---|---|
| **0. Spikes** (1 wk) | Answer the §12 questions. Confirm in RDKit.js: `get_json` gives rings, aromaticity and CIP codes, and SVG drawing takes per-atom colours. Surge + nauty compiled to WebAssembly and tested in a Web Worker: **done** (188 KB, 71 KB compressed). RDKit.js `get_json` and coloured SVG: **confirmed**. Still open: set up OPSIN as a pinned JAR for the test job. Decide builder or editor (§7.2). Freeze the v1 chemistry scope |
| **1. Namer first** (3–4 wk) | **Done** for the whole v1 scope (§6): namer, renderers, name parser for English and German, explanation texts. Names are checked against OPSIN. The namer is the critical path: colouring, analysis and explanations all depend on it. Rule-based IUPAC namer in TypeScript for alkanes, alkenes and alkynes with step recording and structured names. EN and DE renderers. English and German name parsers. E/Z forms. Both name styles. Reference set and OPSIN round-trip tests from day one |
| **2. Core UI** (2–3 wk) | **Done.** Smart input box with detection, safe corrections and "Did you mean …?". Condensed parser. All formats in one result card. Isomer list. Explanation tabs with highlighting. Chain and substituent colouring. i18n (EN + DE keys) |
| **3. Builder + analysis + aromatics** (2–3 wk) | **Done.** Structure Builder with disabled invalid options. Analysis card. Benzene derivatives in the namer |
| **4. Export + polish** (1–2 wk) | **Done** (see §13 for what differs from the plan). PNG, SVG and print layout. "General steps only" toggle, step-by-step reveal and "Try it first" mode, accessibility pass, CI, deploy to the static host |
| **5. More compound classes** (last) | **Done** for the cases in the table in §6. The classes the namer declines today (§6, "Later"), one at a time: ethers, aldehydes and ketones, carboxylic acids and esters, amines, "ylidene" side groups and E/Z in side groups, ring assemblies, fused, bridged and spiro rings, heterocycles, chains above 20 carbons |

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| No library parses condensed formulas, and some condensed formulas have more than one reading | A custom parser with its own test table. Ambiguous input shows every reading as its own row. The Structure Builder's select boxes are the safe alternative |
| RDKit.js lacks an API the namer needs | Phase 0 spike on the `get_json` fields. The namer works on that JSON graph only, so it does not depend on a narrow JavaScript API |
| The WebAssembly file makes the first page load slower | Load RDKit.js in the background while the user types, and cache it in the browser |
| The rule-based namer gives wrong names for edge cases | Tight v1 scope, a cross-check against OPSIN on every name in CI, and a large reference set |
| Our own name parser reads fewer names than OPSIN would | It covers only the in-scope classes (§6) and the common-name dictionary. Unknown names get one clear message and offer the Structure Builder. Every parsed name is cross-checked against OPSIN in CI |
| Surge can compute for a long time without giving an isomer (measured: 0.8 s before the first one for `C30H62`), so a check between isomers cannot stop it on time | The page ends the Web Worker after `ISOMER_TIMEOUT_MS` plus a short grace time and shows what arrived until then |
| Isomer explosion for large formulas | No carbon limit. Generation stops after 50 isomers or `ISOMER_TIMEOUT_MS`, and the app says "at least 50". The exact total is never computed |
| When generation stops early, the first 50 isomers are the ones Surge produces first. Tested: Surge outputs the **most branched** isomers first, so for `C12H26` the straight chain is not among the first 50 | Generate in two stages (`-d2`, then `-d4`) and remove duplicates. The straight chain then always comes first. A `-d3` stage was measured and dropped: for `C30H62` it needs 7 s for 50 isomers, and `-d4` needs 1.5 s. Inside the `-d4` stage the order stays most-branched-first, and the browser sorts the rows (§4.4). For very large formulas the list is therefore the straight chain plus highly branched isomers |
| Explanations too technical for students | Teacher review of the explanation texts, and a "simple / detailed" toggle (later) |
| German nomenclature differs from a literal translation of English names | Names are rendered per language from structured parts, never translated as strings. A German reference column in the test set, reviewed by a German-speaking chemistry teacher |

---

## 12. Open questions for review

Answer these before phase 0. The functional groups decide the namer and name-parser scope.

1. **Platform:** is a web app correct, or do you want a desktop app (for example, for offline classroom use)? The architecture above assumes a web app.
2. **Audience level:** secondary-school level explanations, or university level with full IUPAC 2013 rule citations?
3. **Functional groups:** decided: v1 covers hydrocarbons with halogen, nitro and alcohol groups. Ethers, aldehydes, ketones, carboxylic acids, esters, amines and the other declined classes come last (§6 "Later", phase 5).
4. **Hosting:** decided: **GitHub Pages**, from the public repository `organicChemistry_formulaTranslator`. The site is https://sophiegan25.github.io/organicChemistry_formulaTranslator/. Every push to `main` is built, tested and published by GitHub Actions. Limits: 100 GB traffic per month, no commercial use, and GitHub logs visitor IP addresses for security, so the privacy notice must say so.
5. **Word export:** do teachers need an editable DOCX worksheet? If yes, it comes after v1, made in the browser.

---

## 13. As built

This section lists what the app does today where the text above leaves a choice open, and where the app differs from the plan.

**Input (§4.2)**
- One box reads molecular formulas, condensed formulas, SMILES, systematic names (English and German, both name styles) and about 130 common names. The kind is detected after "Convert" in this order: molecular formula, common name, systematic name, condensed formula, SMILES.
- Text that is both a molecular formula and SMILES (`CO`: carbon monoxide or methanol) is never decided by the app: both readings are offered.
- A name without locants is read as every structure for which the name is right: `methylpropane` is 2-methylpropane, `dichloroethane` gives two structures. A name that is not the preferred one (`2-ethylpropane`) is read and shown with its right name.
- Group names `isopropyl`, `isobutyl`, `sec-butyl`, `tert-butyl`, `vinyl`, `allyl`, `benzyl`, the parents `toluene`, `styrene`, `cumene`, and `o-`, `m-`, `p-` are read. They are never written.
- Condensed formulas: every atom binds to the last atom written that still has a free bond. Bond orders that are not written are worked out. `C6H5`, `C6H4` (three readings), `C2H5`, `NO2`, `COOH` and `CO2H` are known. `C3H7` and longer are not read, because they have more than one reading.
- Lower-case text is checked against the elements up to lawrencium. One reading is applied (`c2h6`), several are offered (`co2`). A word of four or more letters without a digit is tried as a name with one typing mistake first (`propne`).
- A formula without carbon, or with an element outside the scope, gets its own message.

**Result list (§4.4)**
- Rows are grouped by type. Structures without a name are in a closed group at the end.
- A formula with several structures has a box "Why are there several structures?" with the general rule, the number of structures per type, and the degree of unsaturation that all of them share.
- An input that stands for one structure opens its result card at once, without a row to click.

**Explanation panel (§4.5)**
- Six tabs. Steps appear one at a time. Each step has a general rule, an example part, the IUPAC rule number, and a drawing in which the atoms of the step are marked. The numbering step shows the locants in the drawing.
- "Try it first" asks one multiple-choice question per step where a question makes sense. Picking atoms in the drawing is not built.
- When the input was a name, a box "From the name to the structure" explains the way back, for the name the app writes.
- The print layout holds the result card, the analysis and every tab with every step.

**Drawing editor (2026-12-04)**
- The user decided to add a drawing editor after all: Since 2026-12-04 the single input box is gone. Six "Enter as" buttons under the heading (molecular formula, condensed structural formula, displayed formula, skeletal formula, name or SMILES, build structure) each open a drop-down; one is open at a time, and it closes after Convert or "Show result". The two formula fields read the text only as that kind; "Name or SMILES" reads it as the input box did; displayed and skeletal formula open JSME (BSD-3-Clause), served from the app's own files. A skeletal or displayed formula drawn there (hydrogens may be drawn as atoms) gives the name and every other format. The form-based Structure Builder stays.

**Structure Builder (§4.2.1)**
- The form-based builder is kept (open decision of §7.2). Bond orders and carbon atoms are buttons, not select boxes, so a choice that is not available can keep the focus and show its reason. The group is a select box: every group needs one bond, so no group ever has to be switched off.
- 15 groups. A group cannot carry a group. Changing the kind of parent starts a new structure.

**Exports (§4.9)**
- PNG and SVG hold the skeletal drawing, the name, the molecular and condensed formula, the meaning of E and Z, and the colour legend. The typeface in the files is the system's sans-serif typeface.

**Names (§6, phase 5)**
- Every class of phase 5 is read by the name parser too, in English and German and in both name styles. The reference table has 275 compounds, each with four names. OPSIN reads every English name back, and the cross-check names every isomer of 81 formulas (more than 4000 names).
- The Structure Builder still offers the 15 groups of version 1. The new classes are reached by typing.

**Ring assemblies (2026-12-07)**
- Two equal rings joined by one single bond are named as ring assemblies: 1,1′-biphenyl, 1,1′-bi(cyclohexane). A primed locant is stored as the number plus 0.5, so 2 < 2′ < 3 falls out of the lowest-locant comparison. Names are written with the prime sign ′; the parser reads ′ and the apostrophe '. The numbered drawing labels the second ring 1′ … 6′ with an apostrophe, because RDKit's atom labels drop the prime sign.
- The cases the table in §6 lists as not built are declined with the reason "ring-assembly". A side group that would be (4-phenylphenyl) is declined too: its name is biphenyl-4-yl.

**End-to-end and accessibility tests (2026-12-08)**
- `npm run e2e` runs Playwright in Chromium against the production build (`vite preview` of `dist/`), in CI after the build and before publishing. `e2e/app.spec.ts`: molecular formula, condensed formula, name, SMILES, the Structure Builder, the language switch, SVG and PNG export. Every test fails if the page requests anything from another server (§4.10).
- `e2e/a11y.spec.ts`: axe (WCAG 2.0 to 2.2, A and AA) on the start page, an open card, a result with its explanation, the builder and the privacy page, in English and German. The first run found one problem: the hint on the open card had too little contrast (white at 85 % on the action colour). It is full white now.

**Not built**
- End-to-end tests for the drawing editor (JSME), the print layout and phone widths, and colour-blindness simulation (§9).
- The "simple / detailed" toggle of §11.
- A reference set as one CSV file (§9): the reference compounds are in `src/chem/naming/reference.ts`, and the OPSIN cross-check names every isomer of 43 formulas.
