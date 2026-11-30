# Saying what "Quoting Commentary" means (#681)

Status: built 2026-11-29. Danyel chose a caption under the legend, a caption for plain Commentary too, and Sefaria's name kept in the menu.

## The problem

The References overlay's Category menu offers "Quoting Commentary", Sefaria's name for one of its
link sections, and nothing on the page says what it is. A reader can guess that "Commentary"
means notes on the verse; "Quoting Commentary" reads like the same thing.

What it actually counts (`link_bucket()` in `scripts/overlays/commentary/process_sefaria_links.py`):
a link from a commentary that is not a comment on this verse. Usually that is a commentator
writing about some other passage who quotes this verse along the way, as when Abarbanel,
commenting on Amos, quotes Genesis 49:28. It includes commentaries on texts outside the Tanakh
too: a commentary on the Talmud or the Zohar that quotes a verse counts here.

Goal: a reader who picks Quoting Commentary learns, on the spot, what is being counted, with one
example. Non-goals: changing what is counted, or explaining every other category.

## Where an explanation could go

**A. A caption under the legend (recommended).** When the category is Quoting Commentary, the
legend shows one line under its color scale, the same `legendCaption()` that already holds a
commentator's bio when one is chosen. The legend is what the reader looks at to read the map, it
is visible on a phone, and the code path exists. Sketch:

```
 ▢ none  ■■■■■■■■■■■■■■■  1 … 10 … 100
 Commentaries that quote this verse while explaining another passage, as
 Abarbanel on Amos quotes Genesis 49:28. Commentary counts only notes on
 the verse itself.
```

**B. Rename the menu item** to something that explains itself, such as "Quoted in passing by
commentaries", keeping `Quoting Commentary` as the value in the link and in the "Open in Sefaria"
parameter. No new text on screen, but the reader then meets a different name in Sefaria's own
panel, and a label alone can't carry an example, which the issue asks for.

**C. A tooltip on the menu item** (`title` on the `<option>`). The least code, but phones never
show it and desktop browsers barely do inside a `<select>`.

A is the simplest that meets the issue; B could be added on top of it, C is too easy to miss.

## The design (approach A)

- `renderLegend` in `apps/tanakh/src/overlays/references.ts` appends a caption after the axis
  when the category has one. The captions sit in one small table keyed by category, beside
  `WHERE`, so adding one for another category later is one line.
- The caption text is the one sketched above. The example comes from the docstring of
  `link_bucket()`; the builder confirms on Sefaria's connections panel for Genesis 49:28 that
  Abarbanel on Amos appears under Quoting Commentary before shipping it.
- A unit test: with the category set to Quoting Commentary, the legend has a caption; with
  "All linked texts", it has none. (Behavior, not the wording.)
- Screenshots of the legend on desktop and phone go in the PR.

Left to the builder: the exact wording, within one or two sentences and one example.

## Questions for Danyel

1. Approach A (a caption under the legend), as above?
2. Should plain "Commentary" get a caption too, so the two read as a pair? My pick is no: the
   Quoting Commentary caption already says what Commentary counts, and Commentary's name already
   explains itself.
3. Keep Sefaria's name "Quoting Commentary" in the menu, or rename it as in B? My pick is to keep
   it, so the reader sees the same name when they open the verse in Sefaria.
