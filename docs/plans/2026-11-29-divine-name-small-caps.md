# The divine name in small caps

**Issue:** #101
**Date:** 2026-11-29
**Status:** Built (approach 1, look B).

## The problem

The JPS Gender-Sensitive Edition sets the divine name (YHWH) in small caps, Gᴏᴅ or Eᴛᴇʀɴᴀʟ, so it
reads differently from a plain "God" (Elohim). Sefaria's file marks this as `G<small>OD</small>`.
`cleanText` in `scripts/bundle-texts.ts` removes every tag, so the verse panel shows "GOD", which
reads as shouting. The divine name appears in about a quarter of all verses.

## What the source holds

I counted every `<small>` run in `data/texts/*-en.json`. There are three kinds:

- **The divine name:** `G<small>OD</small>` (5,723) and `E<small>TERNAL</small>` (1,263), plus a
  few in footnotes, which the bundle drops anyway.
- **The writing on the wall** (Daniel 5:25–28): MENE MENE TEKEL UPHARSIN, every letter small.
- **A repeated verse set in smaller ordinary type**, as printed Bibles do at the end of
  Lamentations and Ecclesiastes. These runs hold lowercase letters and wrap a divine name inside them.

In the bundled `public/data/all-texts.json`, every all-capital word of two or more letters came
from one of the first two kinds: 5,565 GOD, 1,253 ETERNAL, and the six words in Daniel. There is no
other all-capital word in the English.

## What it would look like

![Today, smaller type, and true small caps, side by side](images/2026-11-29-divine-name-small-caps/options.png)

The left column is today. **A** sets the letters after the first in smaller type, which is what
the source literally says. **B** uses the font's own small capitals, which is how JPS prints it.
At 14px in the system font, A and B are hard to tell apart; both read as a name, not as shouting.
I recommend B because it is the typographic convention the edition follows. Its letters are drawn
for that size, so they don't look thin beside the rest of the text.

The bottom row shows the cases that need care: a search mark around the name still covers the
whole word; Daniel 5:25 comes out all in small caps; and the repeated verse in Lamentations 5:22
stays at normal size, with only its divine name in small caps.

## Approaches

The verse panel can already style stretches of a text: `englishStyles` in
`packages/shell/src/sidebar.ts`, applied by `styleStretches` (`packages/shell/src/textStyles.ts`)
on top of search marks. The Talmud uses it for bold and italic. Each approach adds a third style,
small caps, to that path. They differ only in where the stretches come from.

1. **Find them when the panel opens (recommended, the simplest).** `popupText` in
   `apps/tanakh/src/popup.ts` finds each all-capital word in the verse's English and passes the
   letters after the first as small-caps stretches. The data file does not change, and neither
   does anything else that reads it: search, echoes, verse length and printing all keep reading
   the same plain string. It costs one rule, which holds only because of the measurement above:
   in this edition an all-capital word is always a small-caps word. The bundler refuses any other
   edition, so the rule can't break silently through a new download. MENE would show as M + ᴇɴᴇ
   rather than all small, which nobody would notice.

2. **Record them in the bundle.** `cleanText` notes where each all-capital `<small>` run falls,
   and `all-texts.json` gains an optional list of stretches per verse beside `en`. `en` stays the
   same plain string, so the other readers are again unaffected. This reads the convention from
   the source rather than inferring it from letter case: it buys correctness for a future edition
   or a plain-capital word, and the exact rendering of Daniel 5. It costs a change to the data
   format, keeping offsets in step through `cleanText`'s chain of replacements, and about 1% more
   data to download (around 25 KB compressed on 2.7 MB).

3. **Keep the tags in the text.** Ruled out: every reader of `en` (search, echoes, verse length,
   printing) would have to remove them again, and the panel would have to stop
   building text without `innerHTML`.

## Design (approach 1, look B)

- `TextStyle` gains a third style, small caps. `styleStretches` wraps those runs in an element the
  English panel's stylesheet sets in `font-variant-caps: all-small-caps`. The letters stay
  capitals in the page, so copying a verse still gives "GOD".
- `popupText` returns small-caps stretches for the English: for each all-capital word of two or
  more letters, every letter after the first.
- Only the verse panel changes. The search results list shows short English excerpts too, but it
  is built by the shared search package for every map. It stays as it is (question 2 below).
- Tests: `popupText` gives the expected stretches for a verse with GOD and one without, and a
  search mark over a small-caps name still lays out (the existing `popupStyles` tests cover marks
  over styles).

## Questions for Danyel

1. Find the name when the panel opens (approach 1), or record it in the bundle (approach 2)?
   Recommended: approach 1.
2. Should the search results list get small caps too? Recommended: not now, since the excerpts
   are a few words each and come from a package shared with the other maps.
3. Look A (smaller type) or B (true small caps)? Recommended: B.
