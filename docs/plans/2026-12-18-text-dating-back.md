# Text Dating back on the Tanakh map

Status: approved and built (issue #764): approach A, placed last on the menu, after Echoes. After review, each era has one colour: an orange ramp before the exile and a blue one from it on, dark to light in time. The legend names its source.

## The problem

Text Dating colours each verse by the period scholars date it to, in six eras from before the
monarchy to the Hellenistic. It was taken off the overlay menu in September and later dropped
from the overlay catalog, so a link naming it falls back to no overlay. Its code
(`apps/tanakh/src/overlays/text-dating.ts`), data (`public/data/text-dating.json`, built from the
64 hand-written ranges in `data/text-dating-source.json`) and unit tests are all still here and
still keep up with the overlay contract. #242 asked whether it should come back only through a
link; #764 asks for it on the menu.

## What it looks like when it is put back unchanged

Registering it as it is (a throwaway change, not committed) draws it correctly:

![The whole map: the Torah mostly Persian green, the Former Prophets late-monarchic orange](https://github.com/danyelf/torahmap/blob/30f6da715f597b152d4b340cd32ea76d66fb0984/design-text-dating-whole.png?raw=true)

![Isaiah 40:1 pinned: the dating note in the popup, Proto- and Deutero-Isaiah split at chapter 40](https://github.com/danyelf/torahmap/blob/30f6da715f597b152d4b340cd32ea76d66fb0984/design-text-dating-pinned.png?raw=true)

Three things read wrong:

1. **The legend has the shading backwards.** It says "Darker shades = later within period"; the
   code darkens the *earlier* end of each era (`shadeFactor` runs 0.7 at the era's start to 1.0 at
   its end).
2. **The hover shows raw Markdown.** Every note ends in `[Source](https://…)`, and
   `getHoverInfo` returns the note as it is, so the hover reads `… [Source](https://en.wikipedia…)`.
3. **The pinned popup's "Source" link is dark blue on the dark popup**, nearly unreadable (see
   the second picture).

## Approaches

**A. Put it back and fix what reads wrong (my pick).** The registration below, plus the three
fixes: the caption says darker is earlier, the hover leaves the link out, and the popup's link
takes the popup's own link colour. A small change; a reader sees nothing misleading.

**B. Put it back exactly as it is.** The registration only. Smallest, but it ships a legend that
says the opposite of what the map shows.

**C. Rework the data first.** The ranges are whole books or large blocks, so the Torah is almost
all one colour, and some placings look off: Lamentations is dated exactly 586 BCE, the boundary,
and falls in Late Monarchic rather than Exilic; Ezra, Nehemiah and Chronicles are dated 250–325
BCE and so land in Hellenistic. Reworking the sources is a project of its own and #764 asks for
the overlay back, so I'd file it as a separate issue.

## The design (A)

- **The catalog.** A `TEXT_DATING` entry in `packages/overlay-catalog/src/index.ts` (id, name and
  description, moved out of `text-dating.ts`, which spreads it as the other overlays do). It goes
  last in `OVERLAYS`, after Echoes, and in `IMPLEMENTATIONS` in
  `apps/tanakh/src/overlays/index.ts`. No settings, so no link keys.
- **The three fixes** above, in `text-dating.ts`. The link is cut from the hover text by the same
  pattern the popup already uses to turn it into an `<a>`, written once.
- **Tests.** The link and describe tests that use `text-dating` as their example of an unknown
  overlay (`packages/link/test/link.test.ts`, `link.security.test.ts`,
  `packages/site/test/describe.test.ts`) switch to a made-up id. The unit test loses its "off the
  menu" comment and gains a check that the hover text holds no Markdown link. Two layout states,
  `text-dating` and `text-dating-pinned`, for the screenshots.
- **Text.** README's overlay list gets its line back; `docs/working-in-the-repo.md` drops "off the
  menu on purpose". The credit to Wikipedia returns to the About panel by itself, since credits
  are read from the registered overlays.

## Left to the builder

The exact caption wording, and the popup link's colour (read from what the popup's other links
use).
