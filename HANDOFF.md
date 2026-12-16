# Handoff: Formula Translator

Written 2026-12-07. Read this first, then `PROJECT.md` (the plan; §13 "As built" says what exists) and the session log in `docs/sessions/`.

## 1. What it is

A web app for chemistry class. A student enters a molecular formula, a condensed structural formula, a name or SMILES, or draws a structure. The app shows every possible structure, drawn as skeletal and displayed formulas, named by the IUPAC rules in English and German, with each naming step explained.

- **Live site (public):** https://sophiegan25.github.io/organicChemistry_formulaTranslator/
- **Repository (public):** `organicChemistry_formulaTranslator` on GitHub, branch `main`.
- **Layout:** `frontend/` holds the whole app (no backend). `PROJECT.md` is the plan. `docs/sessions/` holds the decision log.
- **Stack:** Vite 8, React 19, TypeScript 7, Tailwind 4, RDKit.js (drawing and chemistry), Surge compiled to WebAssembly (isomer lists, in a worker), JSME (drawing editor, BSD-3-Clause), Vitest, oxlint. OPSIN (a Java name parser) is used only in CI tests as a cross-check.
- **Code map:** `frontend/src/App.tsx` (page), `frontend/src/text.tsx` (every English and German text), `frontend/src/components/` (Builder, Draw, Detail, Explanation), `frontend/src/chem/` (parsers, names, naming, isomers, explain, analysis, export).

## 2. Current state

Last commits on `main`:

```
7e08dc9 Stop tracking the .serena tool settings
751a7ee Replace the input box with six "Enter as" cards
a0c76ba Enter formulas by kind: four buttons with an input field or a drawing editor
969f90a Name ethers, carbonyl compounds, acids, esters, amines, two-ring systems and heterocycles
6a0057f Read formulas, SMILES and names; explain every step; add builder, analysis and exports
ab49cd6 Add language and name style switches, drop-down details, displayed and condensed formulas
```

Built: phases 0 to 5 of the plan except ring assemblies; the input parsers; the namer and name parser; explanations; hydrocarbon analysis; the Structure Builder; PNG/SVG/print export; the privacy page; English and German; two name styles. The input area has six "Enter as" cards: molecular formula, condensed structural formula, displayed formula, skeletal formula (both open the JSME drawing editor), name or SMILES, and build structure. A card's field closes after Convert or "Show result".

Teacher feedback of 2026-12-15 (committed 2026-12-16): the German label "Halbstrukturformel (Mischformel)", subscripts in every formula, lone pairs in the displayed formula (`lonePairs.ts`), both Kekulé structures of aromatic compounds (`resonance.ts`), amides, nitriles and substituted amino groups in the namer, and an isomer list that starts with likely structures (`isomers/likely.ts`). Decisions: `docs/sessions/9b2566c1-a63c-4815-8162-e62302db3bec.md`.

Last full check (2026-12-16, before the push to `main`): lint clean, build passes, 589 tests passed and 1 skipped, 16 end-to-end tests passed.

## 3. Run, test, deploy

From `frontend/`:

```
npm ci
npm run dev          # Vite dev server; the sessions used: npx vite --port 5199 --strictPort
npm run lint         # oxlint
npm test             # vitest run
npm run e2e          # Playwright + axe against dist/ (run npm run build first; once: npx playwright install chromium)
npm run build        # tsc -b && vite build
npm run build:surge  # rebuild Surge to WebAssembly (pinned Emscripten image, Docker)
npm run setup:opsin  # download the OPSIN JAR (pinned by checksum) for the cross-check tests
```

- `vite.config.ts` copies `node_modules/jsme-editor` to `public/jsme` (ignored by git), so JSME is served from the app's own files.
- Vite refuses a second dev server for the same project ("Found another Vite dev process"). Stop the old one, or pass `--bypass-lock`. A stopped background task may leave its Node process running and still serving the current code.
- **Deploy:** every push to `main` runs `.github/workflows/pages.yml` ("Build, test and deploy": install, build Surge, lint, fetch OPSIN, test, build, publish to GitHub Pages). A push to `main` changes the public site.

## 4. Rules that must not break

- **Privacy (§4.10):** no files, fonts or scripts from other servers; no cookies or tracking. The browser keeps only `lang`, `nameStyle` and `tryFirst` in localStorage.
- **Commits** use the repository's own `user.email` setting (a private GitHub noreply address). Never commit with a personal e-mail address, and never write personal addresses into the repo or the log.
- **Commit or push only when the owner asks.** The repo and the site are public.
- **Session log:** append an entry to `docs/sessions/<session>.md` after each change or decision (files, decision and why, rejected options, open points). No secrets, tokens or personal data in it. Commit it with the change.
- **OPSIN** runs in tests only, never in the app.
- **Names:** the app outputs systematic IUPAC names; common names (acetone, toluene) are read as input only.

## 5. Open work, most important first

1. **Ring assemblies:** two equal rings are built (2026-12-07). Not built: terphenyl, an assembly as a side group (biphenyl-4-yl), rings with a double bond, a principal group on bi(cycloalkanes), another ring next to the assembly.
2. **End-to-end tests:** built 2026-12-08 (`npm run e2e`, Playwright and axe, in CI). Not covered: the JSME drawing editor, the print layout, phone widths, Firefox and Safari.
3. **German texts** were written by the assistant and need review by a German-speaking chemistry teacher.
4. **Open plan questions (§12):** 1. web app or desktop app for offline use; 2. secondary-school or university level explanations; 5. whether teachers need an editable DOCX worksheet.
5. **Accessibility:** the headings inside an open card (`frontend/src/components/Draw.tsx`, the Builder) are `h2` under the `h2` "Enter as"; Escape does not close an open card; nothing was tested with a screen reader.
6. **Not tested:** touch devices and real phones, Firefox, Safari. The JSME toolbar is English only.

## 6. Gotchas

- Two slow tests (`src/chem/names/parse.test.ts` round trip, `src/chem/parsers/input.test.ts` OPSIN) had a 5 s limit and timed out now and then. They have a 30 s limit since 2026-12-07.
- Chromium logs "Permissions policy violation: unload is not allowed in this document" from JSME. It is harmless.
- JSME draws with SVG and divs, not a canvas. In Playwright, click inside `#entry .jsa-resetDiv` (the drawing area is `nth(3)`).
- Chromium on Windows does not hyphenate German. Long German labels in `text.tsx` carry soft hyphens written as `­`. Shell `sed` mangles that escape; edit it with a script or the editor.
- Bash heredocs and `node -e` break on nested backticks and quotes. Long edits work best as small `.mjs` scripts in a scratch folder.
- `.serena/` (local tool settings) is now ignored, but the two files are still visible in commit `751a7ee`. They hold no secrets.
