# Torah Map

An interactive map of the whole Tanakh where every verse has a fixed square. The core principle is
**position stability**: a verse keeps its place whatever analysis is shown, so patterns read
through color and density and the ragged edge of each chapter shows its length. What the map does
is in [README.md](README.md); the packages, test suites, data and deployment are in
[docs/working-in-the-repo.md](docs/working-in-the-repo.md). Issues are on GitHub:
https://github.com/danyelf/torahmap/issues. Cloudflare deploys every push to main.

## Rules

- **Say each thing once.** Before you write a value, a list, a rule or a function, look for where
  it already exists and read it from there. The test is whether the two must change together:
  things that only look alike can stay apart, and a test states its own expected values.
- **Start from the simplest design.** When proposing one, lead with the simplest version that
  works, and say what each addition beyond it buys. `docs/plans/` holds one dated design doc per
  feature, headed with its status; delete one once it is superseded.
- **Branch names start with a word** (`search-total-612`): Cloudflare gives a digit-first branch
  no preview link.
- **Issues** get at least one type (`bug`, `enhancement`, `task`, `chore`, `documentation`), one
  priority (`P0`–`P4`, default `P2`) and one text (`tanakh`, `talmud`, `ieeevis`, `euaiact`,
  `liturgy`, `general`). When you take one, label it `in-progress` and comment the branch it lives in; remove
  the label if you stop without a PR.
- **Work on an issue ends with a PR** against main whose body says `Closes #N`. Push and open it
  yourself; it merges by itself once Danyel approves it and the checks are green.
- **Mark each review on the PR.** When a review of the whole branch is done, comment one line per
  finding and what became of it. The first line is exactly ``Reviewed up to `<short sha>` ``; the
  "Review freshness" check counts the commits after it.
- **A test that also fails on main** gets an issue the first time anyone sees it: search for one by
  the test's name, else file it as a `bug` with the error text and how often it failed. Link it from
  the PR and move on; a failure that matches an open issue needs no second run
  on main.
- **UI changes are not done until Danyel has seen them.** Run `npm run test:browser`, then
  `npm run shots -- <state>...`, embed the Markdown it prints in the PR, commit the share cards it
  redraws, and say what to look at on the preview link.
- **Links need no backward compatibility.** Change the link format or the data files outright.

## Architecture

Pure functions over classes and mutation, one responsibility per module, state kept at the level
it belongs to, no circular dependencies.

- The page never works out where it is running by matching its hostname. Dev server, preview or
  live comes from the build: a `define` in `vite.config.ts`, or `import.meta.env`.
- Every animated change to what the map shows goes through the renderer's picture cross-fade
  (`ColorLayer`, the `fade` uniform in `rendering.ts`). The one exception is the lines of
  `pointers.ts`, grown from a hovered verse or set from a position (the siddur's trail), since a
  cross-fade cannot grow a line.
- Much of how the squares are drawn avoids moiré (the light and dark bands a grid of tiny squares
  makes against the screen's pixels); comments mark each piece. Before changing one, look at zoom
  0.25 and 0.22 on screens of density 1.5 and 2, at rest and while panning.
- A new kit module: which folder, and who uses it? The rule is in the `kit` bullet of
  `docs/working-in-the-repo.md`.
- The controls are listed once, in the About panel (`packages/shell/src/aboutPanel.ts`); keep it in
  step with the code.

## Search

- A single letter is never a word: never searched, returned or clickable. Neither are `{פ}` and
  `{ס}`.
- Search finds the word typed, in every form it takes. A word's meanings narrow its search; each
  term gets one color, never one per meaning.

## Text readers see

- A legend says what the colors mean. How to hover, click or compare is said once, in the About
  panel's Controls table. Long-form docs may explain a control where a page needs it.
- Say what is on the map, not what it reveals or lets you explore. Leave out how the data was
  processed unless the map reads wrong without it.
- Say it once, and shorter: no doubled phrases, no lists of three for rhythm. A legend line can be
  a fragment.
- Names, numbers, sources and quoted text stay as they are.

## Code and comments

- Shorter is better. Assume a reader who can follow the code; prefer a better name or a smaller
  function to a comment.
- Comment only what the code cannot say: a measured number, a decision and why, a constraint not
  visible locally, a failure mode, and not again in the caller, test or doc.
- Write in the present tense about the code as it is. No history, ticket numbers or dates in code;
  they go in the commit message. Mention a rejected approach only when a reader would otherwise
  try it, and say what goes wrong.
- Most of this codebase was written by an agent; its comment habits are not a convention to match.
- **Tests check behavior.** No assertions on text readers see, on counts from the shipped data, or
  on timing. A whole-Tanakh sweep is a report, kept beside its generator. A check that the shipped
  data is valid (unique ids, every story's verses exist) is a test.

## Commands

```bash
npm run format          # Prettier owns formatting
npm run test:browser    # before a PR: the browser tests this branch can break (-- --list, -- --all)
npm run test:layout -- -g <name>   # while working: only the states you touched
```

`.githooks/pre-commit` checks formatting, types and tests before every commit.
