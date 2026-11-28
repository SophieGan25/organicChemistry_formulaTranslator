# Chemical Formula Translator: Project Description

> Status: draft for review
> Date: 2026-11-28 (revised after review)

## 1. Summary

The Chemical Formula Translator is a web application. A user gives it a chemical compound in one of these forms:

- **a typed formula**, such as `C4H10`, `CH3CH2CH=CH2` or `CH3-CH(CH3)-CH3`
- **a picture** of a structural, skeletal or displayed formula, uploaded or pasted
- **a typed name**, either IUPAC (`2-methylbut-2-ene`) or common (`isobutane`, `toluene`)

The app converts the compound into every format at once, shows the results, and opens an **Explanation panel** that shows step by step how it got each result. For example, it shows how an IUPAC name was built from the structure, or how a structure was rebuilt from a name.

An optional **Hydrocarbon Analysis** view classifies the compound (alkane, alkene, alkyne or aromatic). It also counts the carbons and lists every substituent group with its position.

The main audience is chemistry students (upper secondary school and first-year university) and teachers. The explanations matter as much as the conversion. The app must teach the method, not only give the answer.

---

## 2. Goals and non-goals

### Goals
1. Accept three input types: typed formula, image and name.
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
│  │ formula, SMILES or name / drop or paste image │ [ Convert ]  │
│  └───────────────────────────────────────────────┘              │
│  [ Build structure ]   [ Choose image file ]                    │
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

There are no input tabs. One **smart input box** takes typed text and pictures. Two buttons below it open the Structure Builder (§4.2.1) and the file picker.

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

**Pictures**
- A picture can be dropped on the input box, pasted into it (Ctrl+V), or chosen with the file picker button. Formats: PNG, JPG and WEBP. Maximum size: 10 MB.
- Version 1 reads **printed or digital drawings only** (textbook scans, screenshots). Photos of hand drawings are out of scope for v1, because open-source recognition of hand drawings is still unreliable. There is no "printed or hand-drawn?" question.
- Image recognition gives a structure and a confidence score.
- **The recognized structure is always loaded into the Structure Builder (§4.2.1) before conversion.** The user can fix wrong atoms or bonds there. Image recognition is never 100% reliable, so this step is required.
- When confidence is low, the app shows a warning: "Recognition uncertain. Please check the structure."

**If recognition fails**, the app says so and points to the two manual ways: type the formula or name into the same input box, or open the Structure Builder. It never leaves the user stuck at "could not recognize image".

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

**Image correction:** a recognized structure opens in the same builder, with all its choices filled in. If the recognized structure is outside the builder's range (see §6), the app shows it read-only, and the user corrects it by typing a formula, SMILES or name into the input box.

**Open decision: builder or drawing editor.** The form-based builder gets slow for long chains (a 20-carbon chain has 19 bond choices), cannot put a group on a group, and cannot represent every recognized picture. An existing open-source drawing editor would remove these limits. The options are compared in §7.2. Decide in phase 0.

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
3. **One row is open at a time.** Opening a row shows its full result card (§4.3) and its Explanation panel. The other rows stay compact, so 50 isomers stay readable.
4. Results and explanations are computed **only for the row that is opened**, not for every isomer up front.
5. The Explanation panel first explains *why* there are several answers. Example: "The 4 carbons can form one straight chain (butane) or a 3-carbon chain with a branch (2-methylpropane)."
6. **Order of the rows:** the rows are grouped by type (alkanes, cycloalkanes, alkenes …). Inside each group, straight chains come first, then fewer branches before more branches, then alphabetically. E and Z forms sit next to each other.
7. **Isomers outside the naming scope** (§6), for example bicyclic ones, are shown in a separate collapsed group: "Other possible structures (step-by-step naming not available)". They still have drawings and formulas.
8. **There is no carbon limit.** Isomers are generated live on the server (§7.2), which stops after the first `MAX_ISOMERS` isomers. `MAX_ISOMERS` is a build constant (50), not a per-deploy setting. When generation finished, the header gives the exact count. When it stopped early, the header says "At least 50 possible structures. Here are the first 50." and suggests typing a structural formula or name for an exact answer. The exact total is never computed for large formulas: `C30H62` alone has about 4 billion isomers.
9. Generation also stops after `ISOMER_TIMEOUT_S` seconds (default 2). The app then shows the isomers found so far, with the same "at least" message.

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

**Image input**: add a first step, "Structure recognized from image (confidence 92%)".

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
- **Names are rendered, not translated.** The namer never outputs a finished English string. It outputs a **structured name**: a list of parts, each with its role (locants, multiplier such as di-, substituent, parent stem, unsaturation infix, suffix, E/Z descriptor) and the atoms it describes. A small renderer per language turns the parts into text: English (`2-methylbut-2-ene`) or German (`2-Methylbut-2-en`). The same parts drive the name style setting (`but-2-ene` / `2-butene`) and the colouring of name parts (§4.7). German input is parsed by turning the German name into its parts and rendering them as English for OPSIN.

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
- **Most input never leaves the browser.** SMILES, condensed formulas, the Structure Builder, drawing and exports all run in the browser (§7.1). Only three kinds of input go to a server: **names** (to the OPSIN service), **molecular formulas** (to the isomer service) and **pictures** (to the recognition service).
- **Names, molecular formulas and pictures sent to a server** are processed in memory and discarded after the response. They are never written to disk, a database or the logs.
- **Logs** contain only the time, endpoint, status code, duration and input *type* (for example "image" or "name"). They never contain the picture, the typed text or the visitor's IP address.
- **Privacy notice page:** a short page in English and German, linked in the footer, explains all of the points above. If the app is hosted by a school, its data protection officer should review the page.

### 4.11 Abuse protection: upload checks and load limits

**Rate limits are not part of v1.** Most work now runs in the browser, so only picture recognition and name parsing cost server time. If rate limits are needed later, they are added at the reverse proxy (for example Caddy or nginx), not in the app, so the app stays stateless. School networks share one IP address for many students, so any later per-IP limit must allow a whole class.

**Load limit for picture recognition:** the recognition service handles at most `OCSR_MAX_CONCURRENT` pictures at once (default: the number of CPU cores). Further pictures wait in a short queue of `OCSR_QUEUE_SIZE` places. When the queue is full, the service answers HTTP 503 with `Retry-After`, and the app shows: "Many pictures are being read right now. Please try again in a few seconds." This protects the server when a whole class uploads at the same time.

**Upload checks** (following the OWASP File Upload Cheat Sheet):
- Only PNG, JPEG and WEBP are allowed. The type is detected from the file's first bytes (its "magic bytes"), not from the file name or the type the browser sends.
- Maximum file size `MAX_UPLOAD_MB` (default 10 MB). Maximum picture size 4000 × 4000 pixels, which protects against tiny files that expand into huge pictures.
- The picture is decoded and **re-encoded** to a clean PNG before recognition. This removes hidden content and metadata, such as the GPS location in phone photos.
- The upload is never saved and never passed to a shell command.

---

## 5. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| F1 | Parse molecular formulas, condensed formulas and SMILES, with clear errors | Must |
| F2 | Parse IUPAC names (in scope, see §6) and common names from a curated list | Must |
| F3 | Recognize a structure from an uploaded or pasted image | Must |
| F4 | Load the recognized structure into the Structure Builder for correction | Must |
| F5 | Generate molecular and condensed formulas | Must |
| F6 | Render displayed and skeletal formulas as SVG, with PNG download | Must |
| F7 | Generate IUPAC names for in-scope compounds | Must |
| F8 | Generate a step-by-step explanation for every output format (one tab each), with a general rule and an example-specific reason in every step, plus atom highlighting | Must |
| F8a | One smart input box: detect formula, SMILES or name automatically. No input tabs and no format selection | Must |
| F9 | Hydrocarbon analysis: type, carbon count, substituents, DBE | Must |
| F10 | Show every possible translation (isomer) of an ambiguous input as a compact row. Compute results and explanations only for the opened row. No carbon limit: show at most `MAX_ISOMERS` (50) rows, with "at least 50" when generation stopped early | Must |
| F12 | Show no warnings while typing. After "Convert", apply only safe corrections (spacing, case of unambiguous formulas). Offer "Did you mean …?" for typing mistakes and ambiguous case. Show how the input was read | Must |
| F12a | Accept both name styles (`but-2-ene` and `2-butene`) as correct. A setting chooses the style of the output | Must |
| F13 | When picture recognition fails, point to typing in the input box and to the Structure Builder | Must |
| F14 | Download a result as PNG or SVG, and print it (or save it as PDF through the browser) with the full explanation. All made in the browser | Must |
| F15 | Structure Builder with selectable options only (chain or ring, bond type per bond, substituents as group + carbon select boxes). No free-hand drawing | Must |
| F16 | Valence check in the builder ("A carbon atom can form only 4 bonds"): options that would break it are disabled, with the reason shown | Must |
| F17 | Colour the main chain and the substituents differently in pictures, formula text, names, explanations and exports | Must |
| F18 | EN/DE switch for the whole app, including names, explanations and exports. Names are rendered per language from a structured name. Stored in the browser. No accounts | Must |
| F19 | Show E and Z forms of double bonds as separate results, always with the full meaning of the letters written out | Must |
| F20 | Reveal explanation steps one at a time, with an optional "Try it first" mode that asks a question before each answer | Should |

### Non-functional requirements
- **Response time:** text conversions under 1 s at p95 (most run in the browser). Isomer lists within `ISOMER_TIMEOUT_S` (2 s) plus network time. Image recognition under 10 s at p95 on CPU, with up to `OCSR_MAX_CONCURRENT` pictures at once.
- **Accessibility:** meets **WCAG 2.2 level AA** (Web Content Accessibility Guidelines, the international standard; 2.2 is the current version from 2023). In particular:
  - Every structure image has a text alternative, which is its name plus its formula.
  - The whole UI, including the Structure Builder, works by keyboard only.
  - Colour is never the only way meaning is shown, and only colour-blind-safe colours are used (§4.7).
  - Every button and clickable target is at least 24×24 pixels (WCAG 2.2, 2.5.8).
  - Every action works without dragging. The image upload has a file picker next to drag-and-drop (2.5.7).
  - A focused element is never hidden behind a sticky header or popup (2.4.11).
  - Help and the language switch are in the same place on every view (3.2.6).
  - Text contrast is at least 4.5:1 for text.
- **Correctness:** an automated test suite of at least 300 known compounds, each with its name, SMILES and formulas (see §9).
- **Privacy and data protection** (§4.10): no accounts, no cookies, no tracking. Uploaded images are processed in memory and never stored or logged.
- **Abuse protection** (§4.11): strict checks on uploaded files and a load limit for picture recognition. No rate limits in v1.

---

## 6. Chemistry scope

Version 1 is limited on purpose. IUPAC naming is large, and step-by-step explanations need rules the app knows exactly.

**In scope (v1)**
- Alkanes: straight-chain, branched and cyclo.
- Alkenes and alkynes, including several multiple bonds (dienes, enynes).
- E/Z forms of C=C double bonds (same side / opposite sides), see §4.4.
- Aromatic hydrocarbons: benzene, monosubstituted and disubstituted benzenes (with ortho/meta/para shown next to the numeric locants), toluene, xylene, and naphthalene for recognition only.
- Substituents: alkyl groups (methyl to decyl, isopropyl, tert-butyl …), halogens (fluoro, chloro, bromo, iodo), nitro.
- Simple functional groups as the principal group: alcohols (-ol). Possibly also aldehydes, ketones and carboxylic acids, to be confirmed in §12.

**Out of scope (v1)**
- R/S stereochemistry (mirror-image forms of a carbon with four different groups). Such compounds are still named, with a note: "mirror-image forms (R/S) are not shown."
- Fused polycyclic systems other than naphthalene, bridged rings, spiro compounds and heterocycles.
- Inorganic compounds, ions, salts and coordination complexes.

Out-of-scope inputs still get any conversion the cheminformatics library can do safely, such as the molecular formula and rendering. The explanation then says clearly: "Step-by-step naming isn't available for this compound class yet."

---

## 7. Architecture

### 7.1 Overview

```
 Browser (React SPA, static files)
   ├─ RDKit.js (WebAssembly): structure model, SMILES, formulas, SVG drawing, highlights
   ├─ input parsers (molecular, condensed, SMILES) + common-name dictionary
   ├─ rule-based IUPAC namer + step recorder (TypeScript, structured names)
   ├─ name renderers (EN, DE) + German name parser
   ├─ hydrocarbon analyser, Structure Builder
   └─ PNG / SVG / print export
        │  HTTPS / JSON, only for names, molecular formulas and pictures
        ├──────────►  OPSIN service (Java, name → SMILES)
        ├──────────►  isomer service (Python + Surge, molecular formula → first 50 isomers)
        └──────────►  OCSR service (Python, picture → structure, MolScribe)
```

Internally, every input becomes **one canonical structure object** (an RDKit.js molecule). Every output is then generated from that object. This gives N parsers + M generators instead of N×M converters.

**Why the chemistry runs in the browser.** RDKit.js is the official WebAssembly build of RDKit, the same toolkit as in Python. It parses SMILES and molfiles, gives formulas, draws SVG with per-atom and per-bond highlight colours, and checks valence. Its JSON output (`get_json`) lists every atom (element, implicit hydrogens) and bond (atom pair, bond order, stereo), and its RDKit extension adds ring membership (`atomRings`), aromaticity (`aromaticAtoms`, `aromaticBonds`) and CIP ranks and codes (`cipRanks`, `cipCodes`) for E/Z. That is everything the namer needs to walk the structure. Text conversions then need no server: they are instant, they work offline once loaded, and typed input never leaves the device. OPSIN has no browser version, and picture recognition needs an ML model, so these two stay small server-side services.

### 7.2 Components and technology choices

| Concern | Choice | Why |
|---|---|---|
| Structure model, SMILES, formula, rendering | **RDKit.js** (`@rdkit/rdkit`, WebAssembly, BSD licence), in the browser | The official JavaScript build of RDKit, the industry standard. It does molecular formulas, 2D layout, SVG drawing, explicit-H displayed formulas and atom highlighting, with no server |
| Name → structure | **OPSIN** (Java, MIT licence), run as a **small always-on service** with its own Docker image | The most accurate open-source IUPAC name parser. It has no browser version. Starting Java for every name is slow, so a service that stays running answers in milliseconds and keeps the 1-second target safe. The browser calls the relative path `/api/v1/name`. The reverse proxy routes it to the service at `OPSIN_URL`, so the same frontend build works in every deploy |
| Structure → IUPAC name | **Custom rule-based namer** in TypeScript (in scope per §6), working on the RDKit.js JSON graph | No reliable open-source structure-to-name tool exists. Also, the Explanation panel needs to know *which rule* was applied at each step, and a black-box namer cannot give that. The namer records each decision as it goes, and those records become the explanation steps. It outputs a **structured name** (§4.8), not a string |
| Name verification | Round trip: our name → OPSIN → structure, which must match the input | Catches namer bugs automatically. Runs in the test suite on every reference compound |
| Image → structure (OCSR) | **MolScribe** (open source, printed and digital pictures only) | Published benchmarks show it clearly ahead on printed drawings. It also gives atom positions and runs on CPU. One model means one ML framework (PyTorch) in the image. Hand-drawn recognition (DECIMER) is left for later. Phase 0 confirms the choice on our own sample pictures and checks the licence |
| Structure Builder | **Custom React component** (form-based). See the open decision below | Users select options and never draw. The builder's state (chain, bond orders, substituents as group + carbon) becomes SMILES. The valence check runs in the browser, so invalid options are disabled before the user picks them |
| Common names | A curated JSON dictionary mapping common name → SMILES, about 200 entries, with English and German names | Simple and reviewable |
| German names | **Per-language renderers** of the namer's structured name, plus a German name parser that produces the same structure (§4.8) | OPSIN understands only English names. German input becomes name parts, which are rendered in English for OPSIN. Output names are rendered in German directly, never translated from an English string |
| UI translation | **react-i18next** + `en.json` / `de.json` | A standard library. The language switches without a reload |
| Colouring | RDKit.js highlight colours per atom and bond. A role map (chain or substituent) comes from the namer's parent-chain step | The namer already knows the parent chain, so the colour roles cost no extra work |
| Export | Browser only: SVG from RDKit.js, PNG through an HTML `canvas`, PDF through the browser's print dialog and a print stylesheet | No server code, no cairo, no python-docx |
| Isomer enumeration | **Surge** 2.0 (open-source structure generator, C, Apache-2.0 licence), run **live** in the isomer service. The Surge binary is compiled statically, with nauty, and vendored into the image at build time. The service starts Surge directly (never through a shell) as `surge -S -R -d<n> <formula>`, reads its SMILES output line by line, and kills it after `MAX_ISOMERS` (50) isomers or `ISOMER_TIMEOUT_S` seconds. It runs in **stages** of maximum branching: `-d2` (unbranched chains and rings), then `-d3`, then `-d4`, removing duplicates, until 50 isomers are found. RDKit (Python) then adds the E/Z forms, and the result is cut to 50 again | Surge is very fast and well tested, so no custom generator is written. Generating ahead of time cannot work without a carbon limit, because the counts explode. Stopping early keeps every request cheap. The stages are needed because Surge outputs the most branched isomers first (see §11) |
| Isomer service | Same `backend/` image as the OCSR service, run as its own process type (`isomers`) | Light and fast, so it must not wait behind slow picture recognition. One image keeps one codebase |
| Upload checks | **Pillow** (decode, size check, re-encode) + magic-byte check, in the OCSR service | A standard library |
| Frontend | React + TypeScript + Vite | A standard stack. The build output is static files |
| OCSR service | Python 3.12 + FastAPI + Uvicorn, in `backend/` | MolScribe is a Python library. FastAPI binds its own port |

**Open decision: drawing editor instead of the form-based builder.** If phase 0 shows the form builder is too limited (§4.2.1), these open-source editors run fully in the browser:

| Editor | Licence | Notes |
|---|---|---|
| **Ketcher** (EPAM) | Apache-2.0 | Full editor, React component (`ketcher-react`). Its standalone mode runs in the browser with WebAssembly, so no Indigo server is needed. Large bundle |
| **JSME** | BSD | Small and simple, works on touch devices (iPad, Android). Widely used on teaching websites. Not a React component, so it needs a thin wrapper |
| **OpenChemLib JS** (`openchemlib`) | BSD-3-Clause | Toolkit with its own structure editor in the full build, and SVG drawing. React components exist in `react-ocl`. A second toolkit next to RDKit.js |
| **Kekule.js** | MIT | Pure JavaScript toolkit with an editor widget (Composer) and a React wrapper project. Smaller community |

Recommendation: keep the form builder for v1, because it fits the "select, don't draw" teaching idea. If an editor is needed, try **JSME** first (small, touch-friendly, made for teaching), and **Ketcher** second (most complete). Every editor exports a molfile or SMILES, so it plugs into the same RDKit.js structure model.

### 7.3 API sketch

Conversion, naming, explanations, analysis and export run in the browser, so they have no API. Only three server calls remain:

```
POST /api/v1/name           (OPSIN service)
  { "name": "2-methylbut-2-ene" }        // always English; German input is rendered to English first
→ { "smiles": "CC=C(C)C" }  or  HTTP 422 { "error": "unparsable", "detail": "..." }

POST /api/v1/isomers        (isomer service)
  { "formula": "C5H10" }
→ { "isomers": ["C=CCCC", "C/C=C/CC", ...],     // at most 50 SMILES, E/Z forms included
    "complete": true }                          // false = stopped early, so the app says "at least 50"
  HTTP 422 { "error": "unparsable" } for a formula Surge cannot take

POST /api/v1/recognize      (OCSR service)
  multipart image
→ { "molfile": "...", "confidence": 0.92 }
  HTTP 415 wrong file type · 413 too large · 503 + Retry-After when the queue is full (§4.11)

GET  /api/v1/health         liveness / readiness, on each service
```

The recognize endpoint returns a **molfile**: a standard text format (MDL Molfile, V2000) that lists every atom with its 2D coordinates and every bond with its type. Unlike SMILES, it keeps the atom positions from the picture, so the structure can be drawn the way it looked in the picture. RDKit.js reads it in the browser and fills the Structure Builder from it.

### 7.4 Twelve-factor compliance

This project is a web service, so it follows the twelve-factor methodology:

| Factor | How it is applied |
|---|---|
| I. Codebase | One git repo (frontend + OCSR service + OPSIN service), deployed to dev, staging and prod |
| II. Dependencies | `package-lock.json` (frontend, including `@rdkit/rdkit`), `pyproject.toml` + `uv.lock` (OCSR service). The OPSIN JAR and the MolScribe model weights are pinned and vendored into their images at build time, not taken from the host |
| III. Config | All per-deploy values come from env vars: `PORT`, `OPSIN_URL`, `OCSR_URL`, `ISOMERS_URL` (read by the reverse proxy), `MAX_UPLOAD_MB`, `OCSR_MAX_CONCURRENT`, `OCSR_QUEUE_SIZE`, `ISOMER_TIMEOUT_S`, `LOG_LEVEL`. `MAX_ISOMERS` (50) is a build constant, because it is part of how the app works, not of a deploy. The frontend build holds no per-deploy values: it calls relative `/api/v1/...` paths. Nothing is hardcoded, and there are no "environment" groups |
| IV. Backing services | The OCSR service is reached through the `OCSR_URL` attached resource, the isomer service through `ISOMERS_URL`, and the OPSIN service through `OPSIN_URL` |
| V. Build/release/run | A CI pipeline builds immutable Docker images tagged with the git SHA. The Surge binary is compiled into the `backend/` image during the build. Release = images + env config. Run starts the images |
| VI. Processes | Stateless. Names and pictures are processed in memory per request. There are no accounts, sessions or shared counters. Settings are stored in the browser |
| VII. Port binding | Each service binds to `$PORT`. The frontend is static build output, served by the reverse proxy (`web`) or a CDN |
| VIII. Concurrency | There are four process types: `web` (reverse proxy serving the static frontend), `ocsr` (picture recognition), `isomers` (isomer generation, same image as `ocsr`) and `opsin` (name parser). Each scales independently |
| IX. Disposability | Fast startup. On SIGTERM the process stops accepting requests and finishes in-flight ones. The OCSR model loads at startup, not on the first request |
| X. Dev/prod parity | Dev uses the same Docker images through `docker compose` |
| XI. Logs | Structured JSON logs to stdout only. No log files. No pictures, typed input or IP addresses in logs (§4.10) |
| XII. Admin processes | One-off scripts run in the same image as their service, for example running the reference test suite: `docker compose run ocsr python -m chem_translator.admin.<task>` |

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
│  │  ├─ names/             EN and DE name renderers, German name parser
│  │  ├─ analysis/          hydrocarbon classifier, substituent finder, DBE
│  │  └─ export/            PNG, SVG, print stylesheet
│  ├─ src/locales/ (en.json, de.json, explanation templates)
│  ├─ data/common_names.json
│  └─ tests/reference_compounds.csv
├─ backend/                 OCSR + isomer services: FastAPI + MolScribe, Surge + RDKit
│                           (package chem_translator, one image, two process types)
├─ opsin-service/           small Java HTTP service around OPSIN
├─ docker-compose.yml
└─ PROJECT.md
```

---

## 9. Testing strategy

- **Reference set:** about 300 curated compounds across all in-scope classes. Each row has the IUPAC name, SMILES, molecular formula, condensed formula, the expected hydrocarbon type and the expected substituents. This CSV drives most tests.
- **Round-trip tests:** name → structure → name and SMILES → name → SMILES must be stable.
- **Namer vs OPSIN cross-check:** every generated name must parse back, through OPSIN, to the same structure.
- **Explanation tests:** snapshot tests of the step lists for about 30 textbook examples, reviewed by a chemistry teacher.
- **OCSR benchmark:** about 100 printed and digital pictures (textbook scans, screenshots), with an exact-match target of at least 85%.
- **OCSR load:** 30 pictures sent at once (one class) are all answered or get HTTP 503 with `Retry-After`. None time out.
- **Isomers:** small formulas give the exact, complete list (`C4H10` gives 2, `complete: true`). A large formula (`C30H62`) answers within `ISOMER_TIMEOUT_S` with 50 isomers and `complete: false`. The Surge process is always ended after the response.
- **E/Z:** reference compounds with both forms. Typed input without E or Z must give both rows. Every place that shows (E) or (Z) must also show the full meaning.
- **Name styles:** `but-2-ene` and `2-butene` (and `But-2-en` / `2-Buten`) must give the same structure, and the output must follow the chosen style.
- **German names:** the reference set has an extra German name column. The German renderer must give that name on every row, and the German parser must give back the same structure.
- **Valence check:** unit tests for every way to exceed 4 bonds in the builder (bond change, added substituent, ring closure). Each must show the option as disabled, with the reason.
- **Input correction:** a table of messy inputs and their expected readings. Safe ones are corrected (`c2h6`, `ch3 ch3`). Unsafe ones must give "Did you mean …?" and never convert on their own (`propne`, which could be propane or propene; `co2`; `no`; `cs`).
- **Condensed parser:** a table of condensed formulas and their expected SMILES, including ambiguous ones, which must show every reading.
- **Export:** PNG and SVG open without errors and are checked by size and type. The print layout is checked in Playwright (explanation steps present).
- **Frontend:** component tests, plus Playwright end-to-end tests for the input box (formula, SMILES, name, picture), the builder, the isomer list, the language switch and the export buttons.
- **Accessibility:** automated WCAG 2.2 checks with axe in CI, plus colour-blindness simulation of every screen.
- **Upload checks:** renamed, oversized or fake picture files are rejected.

---

## 10. Milestones

| Phase | Deliverable |
|---|---|
| **0. Spikes** (1 wk) | Answer the §12 questions. Confirm in RDKit.js: `get_json` gives rings, aromaticity and CIP codes, and SVG drawing takes per-atom colours. Test MolScribe on printed sample pictures. Check the MolScribe licence (Surge: Apache-2.0, confirmed). Set up the OPSIN service. Decide builder or editor (§7.2). Freeze the v1 chemistry scope |
| **1. Namer first** (3–4 wk) | The namer is the critical path: colouring, analysis and explanations all depend on it. Rule-based IUPAC namer in TypeScript for alkanes, alkenes and alkynes with step recording and structured names. EN and DE renderers. E/Z forms. Both name styles. Reference set and OPSIN round-trip tests from day one |
| **2. Core UI** (2–3 wk) | Smart input box with detection, safe corrections and "Did you mean …?". Condensed parser. All formats in one result card. Isomer list. Explanation tabs with highlighting. Chain and substituent colouring. i18n (EN + DE keys) |
| **3. Builder + analysis + aromatics** (2–3 wk) | Structure Builder with disabled invalid options. Analysis card. Benzene derivatives in the namer |
| **4. Image input** (2 wk) | OCSR service (MolScribe), upload checks, load limit, correction in the builder, confidence warnings |
| **5. Export + polish** (1–2 wk) | PNG, SVG and print layout. "General steps only" toggle, step-by-step reveal and "Try it first" mode, accessibility pass, Docker and CI, deploy |

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| Image recognition errors | Hand drawings are out of scope for v1. A user-correction step is always shown, plus a confidence score and a benchmark in phase 0 |
| A whole class uploads pictures at once | A concurrency cap and a short queue in the OCSR service, with HTTP 503 + `Retry-After` and a clear message (§4.11) |
| No library parses condensed formulas, and some condensed formulas have more than one reading | A custom parser with its own test table. Ambiguous input shows every reading as its own row. The Structure Builder's select boxes are the safe alternative |
| RDKit.js lacks an API the namer needs | Phase 0 spike on the `get_json` fields. The namer works on that JSON graph only, so it does not depend on a narrow JavaScript API |
| The WebAssembly file makes the first page load slower | Load RDKit.js in the background while the user types, and cache it in the browser |
| The rule-based namer gives wrong names for edge cases | Tight v1 scope, a cross-check against OPSIN on every name, and a large reference set |
| Isomer explosion for large formulas | No carbon limit. Generation stops after 50 isomers or `ISOMER_TIMEOUT_S`, and the app says "at least 50". The exact total is never computed |
| When generation stops early, the first 50 isomers are the ones Surge produces first. Tested: Surge outputs the **most branched** isomers first, so for `C12H26` the straight chain is not among the first 50 | Generate in stages of maximum branching (`-d2`, `-d3`, `-d4`) and remove duplicates. The straight chain then always comes first. Inside the `-d3` and `-d4` stages the order stays most-branched-first, and the browser sorts the rows (§4.4) |
| The Java dependency (OPSIN) | OPSIN runs as its own small service with its own Docker image |
| Explanations too technical for students | Teacher review of the explanation texts, and a "simple / detailed" toggle (later) |
| German nomenclature differs from a literal translation of English names | Names are rendered per language from structured parts, never translated as strings. A German reference column in the test set, reviewed by a German-speaking chemistry teacher |
| The builder cannot represent every recognized image | The builder covers the in-scope classes (§6). Anything else is shown read-only and can be corrected by typing into the input box. A drawing editor is the fallback (§7.2) |

---

## 12. Open questions for review

Answer these before phase 0. Hosting decides the infrastructure, and the functional groups decide the namer scope.

1. **Platform:** is a web app correct, or do you want a desktop app (for example, for offline classroom use)? The architecture above assumes a web app.
2. **Audience level:** secondary-school level explanations, or university level with full IUPAC 2013 rule citations?
3. **Functional groups:** should v1 cover only hydrocarbons + halo/nitro/alcohol substituents, or also aldehydes, ketones, carboxylic acids, esters and amines?
4. **Hosting:** decided: an Apple Silicon Mac mini, reached through **Tailscale**. All images are built for `linux/arm64`. Router ports stay closed. Still open: only devices in the tailnet (private), or public through Tailscale Funnel?
5. **Word export:** do teachers need an editable DOCX worksheet? If yes, it comes after v1, made in the browser.
6. **Naphthalene:** it is listed for recognition only, but the builder cannot build it and the namer cannot name it, so a recognized naphthalene has no way forward. Choose one: remove it from v1; show it read-only with formulas and drawings only (no step-by-step name); or add it fully (builder parent, namer rule, explanation).
