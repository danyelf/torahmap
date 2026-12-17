# Overlays return one picture

**Issue:** #746
**Date:** 2026-12-14
**Status:** Approved. Part 1 is built in #748. Part 2, the legend swatches, is #749; checked
against the code after #747 on 2026-12-16, with the details under "Part 2, as it will be built".

## Why

An overlay hands the shell what to draw in pieces. `colorsFor`, `standoutsFor` and `halosFor` each
return one list, one entry a square, and `toolsPicture` (`packages/shell/src/itemColoring.ts`)
puts the lists back together as the engine's `Picture`, which has a field for each. The legend row
is in pieces too: `OverlaySummary` has four ways to say "colored squares".

Every overlay shares these types, so an idea for one changes them for all. Since 2026-10-16, 40
merges touched one app's overlays and 13 of them changed `packages/shell/src/overlays/types.ts`:

| Why | Changes |
|---|---|
| Something new to draw: standouts, halos, pointers, a backdrop | 6 |
| A new shape of legend summary: a strip, steps, groups, names for colors | 5 |
| Comparing two verses (Echoes) | 2 |
| A Sefaria link setting | 1 |

One change is in two rows.

The pieces cost something in the overlays as well:

- Trop looks up the same derived data in all three hooks, and Echoes works out its matches once for
  standouts and again for halos.
- The VIS Citations overlay wraps two others and forwards each hook by hand. It forwards colors and
  standouts but not halos, so a halo added to either inner overlay would silently not show.

## Goals

- An overlay says what it draws in one place, in the engine's own type.
- The legend has one way to say "colored squares".
- **Nothing a reader sees changes**, and neither do links, stories or telemetry.

## Approaches

- **A. The picture only.** Covers the first row of the table.
- **B. The picture and the legend's squares.** Covers the first two rows, 10 of the 13. **Chosen.**
- **C. B, and the comparison hooks gathered into one optional group.** Only Echoes compares
  squares, so there is one example to design from. Wait for a second.

B does not make new effects free. A new one still needs its engine work and a field on `Picture`;
what goes away is a separate hook, its call, and its forwarding in any overlay that wraps another.

## Part 1: the picture

A **picture** says how every square on the map is drawn right now: a list with an entry per square,
not an image. With a common trop mark picked, Trop decides this for each verse:

| Verse | Color | Stands out: drawn over the rest, never too small to see | Halo |
|---|---|---|---|
| Without the mark | dark gray | no | no |
| With it twice | pink | no | no |
| With unusually many | pale peach | yes | yes |

That table is the picture. Today the shell asks for it a column at a time (`colorsFor`,
`standoutsFor`, `halosFor`) and puts the columns back together. Here it asks once and gets the
table, so a new way to draw a square is a new column rather than another hook.

```ts
/** What an overlay draws: a null color is the square's base color. */
export type OverlayPicture = Pick<Picture<ItemColor | null>, 'colors' | 'standout' | 'halo'>;

pictureFor(args: PictureArgs<T, S, D>): OverlayPicture;   // replaces the three hooks
```

`Pick`, because the rest of `Picture` is not an overlay's to set: `rings` shows a search match over
an overlay, `uncolored` is filled in with the base colors, and `growth` belongs to a fade. The
shell would ignore them, so the type does not offer them.

Trop, for example:

```ts
pictureFor({ items, settings, data }) {
  const derived = derivationFor(data, settings);
  const reaches = (item: TanakhLayout, least: number) => countAt(item, derived!) >= least;
  return {
    colors: items.map((item) => tropColorAt(item, derived)),
    standout: items.map((item) => !!derived && reaches(item, derived.glowFrom)),
    halo: items.map((item) => !!derived && reaches(item, derived.haloFrom)),
  };
},
```

An overlay that only colors returns `{ colors }`. Citations becomes a single forward, which carries
whatever the inner overlay draws.

In the shell:

- `combineLayers` takes the overlay's picture in place of its colors, its standouts and its halos,
  which are three separate arguments today.
- `toolsPicture` keeps its signature. From the search it uses the colors alone, as now: every match
  stands out.
- `overlayColorsFor` goes; only `toolsPicture` and tests call it.
- `hoverChangesColors` and `pinChangesColors` become `hoverChangesPicture` and
  `pinChangesPicture`: Echoes' standouts and halos already follow the hover, so they were never
  only about colors.

It touches 14 overlays and the shared search, and 65 calls in 19 test files. Most of those become
`pictureFor(args).colors`.

## Part 2: the legend's squares

`OverlaySummary` loses `colors`, `colorNames`, `groups` and `steps`, and gains:

```ts
/** Runs of squares: those in a run touch, and a gap parts one run from the next. */
swatches?: readonly (readonly Swatch[])[];

export interface Swatch {
  color: string;
  /** What a story's square, `{■ name}`, calls it. */
  name?: string;
  /** The legend writes the name beside the square. */
  showName?: boolean;
  glows?: boolean;
}
```

Each of today's shapes is a case of it:

| Today | Who uses it | Becomes |
|---|---|---|
| `colors` | references, Trop, Text Dating, picked rabbis, VIS lists | a run per color |
| `colors` with `colorNames` | Echoes | a run per color, with `name` |
| `groups` | Talmud dating, VIS kinds and sections | the same runs |
| `steps` | Trop | a run per step, with `name`, `showName` and `glows` |

A helper, `apart(colors)`, makes a run per color for the first row. `detail`, `strip` and search's
`terms` stay as they are.

**The limit of six squares goes.** `colors` is cut at six and `groups` is not, and the VIS kinds and
sections use a single group only to avoid the cut. No overlay's `colors` is longer than six: picks
stop at four, and the longest list is Text Dating's six eras. So the limit cuts nothing today.

`summaryHtml` and `swatchColors` (`scrollytelling/swatches.ts`) then each read one list.

### Part 2, as it will be built

Checked against the code after the kit moved (#747). The plan stands; these are the details it
left open.

- **Where.** `OverlaySummary` is now in `packages/kit/src/contracts/overlay.ts`. `Swatch` and
  `apart` go beside it: `apart` is used by four apps, and the file already holds small shared
  values (`DIMMED_GRAY`, `NO_OVERLAY`).
- **Markup.** Each run is a `.summary-group`, as a group is today; a swatch with `showName` is a
  `.summary-step` inside it, as a step is today. Both are `inline-flex` with no padding, so a run
  of one should take the same space as today's bare square or step. The layout screenshots,
  compared by pixel before and after, are the check. Markup that would come out byte-identical
  (a lone square left bare) is the fallback if the pixels differ.
- **Order.** The strip, then the runs. No overlay gives both today, nor steps and colors together,
  so the order of the old fields does not matter.
- **Trop** keeps its own legend kinds, but its `steps` become `Swatch[]` with `name`, `showName`
  and, on the last, `glows`, so the step type is said once.
- **`swatchColors`** reads `name` from every swatch in place of `steps` labels and `colorNames`.
  Search terms and the strip's ends stay as they are.
- **Tests.** `panelSummary.test.ts` and `swatches.test.ts` move to the new field, as do the
  overlay tests that read `groups` or `steps` (`ieeevis/foldedLegend`, `talmud/dating`,
  `tanakh/trop`), keeping the values they expect.

## Not in this change

- **Pointers** (`pointersFor`, `grownPointersFor`). A pointer runs between two squares, so it is
  not a row of a table with a row for each square. The full list is made once for each settings
  and data, and the hover only picks which of them grow. In a picture worked out again on each hover,
  that saving would be lost.
- **Folding `hoverChangesPicture` and `pinChangesPicture` into one.** One "what the picture depends on" key could
  replace both, but Haftarah answers differently for the hover and the pin, so it is not a simple
  swap.
- **The comparison hooks** (C above).
- **Groups of verses.** An overlay could name its groups (the verses with a mark twice, the verses
  of an era) and have both the map and the legend drawn from them. Verse Length is a continuous
  scale and Echoes depends on the verse pointed at, so neither fits, and nothing needs groups yet.
  A passage to select and read (#618) is a different thing: a run of consecutive verses.
- **Moving these types out of the shell**, which is #747 and comes after.

## Order and checking

Two pull requests, each leaving the map working: part 1, then part 2. Part 2 closes the issue.

- **Pictures.** `toolsPicture` has the same signature before and after, so one throwaway script can
  run against both. For every overlay it records the picture over the shipped data, with the
  default settings and one other, with nothing focused, a square hovered and a square pinned. The
  two records must be identical.
- **Legends.** `npm run test:layout:shots` before and after part 2, and the pictures compared by
  pixel.
- **Tests.** The existing ones move to the new names and keep the values they expect. One new test:
  Citations passes on everything its inner overlay draws.
- `npm run test:browser` before each pull request.

## Assumed, not checked

- The code above has not been compiled.
- A run of one square, wrapped in `.summary-group`, should take the same space as today's bare
  square. That is from reading `frame.css`; the pixel comparison settles it.
