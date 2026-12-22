# What a review looks for

A change that breaks a rule in `AGENTS.md` is a finding. So is each of these, even when the change
works. In this order:

1. The same thing done in two places, or two ways: logic, lists, strings, types. Look beyond the
   files the change touches: at the other apps, at `scripts/`, and at the Python that writes a data
   file beside the TypeScript that reads it.
2. A value written out where one named constant or one source of truth should be read.
3. Anything computed twice.
4. Cleverness, indirection or machinery the change does not need; dead code, including what an
   earlier round of the same change left behind.
5. Code in the wrong place. What each app and package is for is under "Project structure in detail"
   in `docs/working-in-the-repo.md`. An overlay's content lives only under
   `apps/tanakh/src/overlays/`.
6. Prose in comments, docs and messages: cut by default, and argue for what stays.

## Not findings

- Two things that look alike but need not change together.
- A shared helper, parameter or class option that would have one caller, or that makes the code
  longer.
- Computing something cheap twice, where avoiding it takes a cache or a longer signature.

## Skip

`package-lock.json`, `docs/plans/`, and the generated files: `public/data/` and
`packages/stories/src/generated.ts`.
