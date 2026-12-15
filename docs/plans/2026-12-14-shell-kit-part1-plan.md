# Shell kit, part 1: untangle — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Delete this file in prep for merge.

**Goal:** The four modules bound for the kit stop importing the running app, with nothing moved yet.

**Architecture:** Each tangle gets a new shell module, or a new field on `Shell`, that holds only
what the kit needs. The modules stay in `packages/shell`; part 2 moves them.

**Spec:** `docs/plans/2026-12-14-shell-kit.md`, "Untangling first".

## Global Constraints

- Nothing a reader sees changes, and neither do links, stories or telemetry.
- No module created here imports `frame.ts`, `sidebar.ts`, `analytics.ts` or `scrollytelling/driver.ts`.

## Review Focus

1. An event an app reports must still reach analytics with the same fields, and an error must still be logged to the console and sent once per visit.
2. An event sent before analytics has loaded is dropped, not thrown.
3. A Hebrew word click in the Tanakh popup must still open the word menu.
4. The control classes' CSS must still load on every page that draws a control.

---

### Task 1: `controls.ts`

- `packages/shell/src/controls.ts` holds `CONTROL`, `icon` and the `./styles/controls.css` import.
- `panel.ts` keeps `panelHtml`.
- Every importer of `CONTROL` or `icon` reads them from `controls.ts`: 5 app files, 7 shell files, `packages/search/src/termRows.ts` and `test/panel.test.ts`.
- Check: typecheck and `npx vitest run test/panel.test.ts`.

### Task 2: `popupText.ts`

- `packages/shell/src/popupText.ts` holds `PopupText` and `WordClick`, importing `TextLink` and `TextReference` from `textLinks.ts` and `TextStyle` from `textStyles.ts`.
- `sidebar.ts` imports them from there, and stops re-exporting `TextStyle`.
- `app/text.ts`, `apps/tanakh/src/popup.ts`, `apps/talmud/src/english.ts` and the shell's popup tests read the types from `popupText.ts` and `textStyles.ts`.
- Check: typecheck.

### Task 3: `Shell.onWordClick`

- Test first: in `apps/tanakh/test`, a test that `listenForWordClicks` registers its handler through the host's `onWordClick`. Watch it fail.
- `Shell` gains `onWordClick(handler: ((click: WordClick<I>) => void) | null): void`.
- `main.ts` passes `setWordClickHandler`.
- `WordClickHost` picks `onWordClick`, and `wordClicks.ts` drops its `sidebar.ts` import.
- Check: the new test, and `test/sidebar-word-clicks.test.ts`.

### Task 4: `report.ts`

- Test first, in `test/report.test.ts`:
  - "drops an event sent before a reporter is installed";
  - "passes events and errors to the installed reporter";
  - "logs an error to the console whether or not a reporter is installed".

  Watch them fail.
- `packages/shell/src/report.ts`:
  - `interface Reporter { track<E extends EventName>(event: E, fields: EventFields<E>): void; error(source: ErrorSource, message: string): void }`;
  - `installReporter(reporter: Reporter | null)`, `track`, `reportError(source, error, context?)`;
  - moved from `analytics.ts`: `errorMessage`, `PickHow`, `trackOverlayPick`, `trackSearchExecute`, `trackWordMenuOpen`, `trackWordSearch`.
- `analytics.ts` calls `installReporter({ track, error: trackError })` when it loads, and keeps everything else.
- `dataFiles.ts`, `main.ts` and every app reading these names (including each `main.ts`) import them from `report.ts`.
- The existing tests (`apps/tanakh/test/unit/telemetry/analytics.test.ts`, `test/dataFiles.test.ts`) keep their expected values and change only their imports.
- Check: `npm test`.

### Task 5: Verify and hand off

- Grep: none of `controls.ts`, `popupText.ts`, `report.ts`, `dataFiles.ts`, `panel.ts` minus `panelHtml`, or `app/text.ts` reaches `frame`, `sidebar`, `analytics` or `driver`.
- `npm run build`, `npm run test:browser`, and the layout screenshots before and after, compared byte for byte.
- A fresh reviewer reads the whole branch.
- Update PR #750 (Tested section), and hand off implementation on the board.
