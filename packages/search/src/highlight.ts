// Marking search terms inside a piece of text: which stretches a term claims,
// and the <mark> spans that show them.
//
// Everything here takes the terms as an argument, so nothing in this file knows
// what the search currently holds.
import { TERM_PALETTE } from '@torahmap/kit/picks/palette.ts';
import {
  type Color,
  colorToCss,
  colorToCssAlpha,
  joinAdjacent,
  overlaps,
  type TextRange,
} from '@torahmap/utils';
import type { SearchLanguage } from './language.ts';
import { matchRanges, type MatchMode } from './matching.ts';
import { colorIndexAt, type SearchTerm } from './terms.ts';
import { quoteText, type Snippet } from './textIndex.ts';

/** How each term is matched: its mode, and the stretches its extra mode claims, if it is in one. */
export interface TermMatcher {
  modeOf(term: SearchTerm): string;
  /** Stretches of `text`, in its own positions; null for a term matched by its text. */
  rangesOf?(term: SearchTerm, text: string, language: SearchLanguage): TextRange[] | null;
}

const MARK_ALPHA = 0.4;

/** A mark in `color`, as a term's mark looks; the Liturgy's Sources overlay marks quotes so. */
export function colorMark(text: string, color: Color): HTMLElement {
  const element = document.createElement('mark');
  element.style.background = colorToCssAlpha(color, MARK_ALPHA);
  element.style.color = '#fff';
  element.textContent = text;
  return element;
}

/**
 * A term's mark, in the term's color. Both highlighters in this file go through here. A
 * translation's look is the `mark.translation` rule, in the color it is given here.
 */
export function mark(text: string, colorIndex: number, translation = false): HTMLElement {
  const color = TERM_PALETTE[colorIndex];
  if (!translation) return colorMark(text, color);
  const element = document.createElement('mark');
  element.className = 'translation';
  element.style.setProperty('--mark-color', colorToCss(color));
  element.style.color = '#fff';
  element.textContent = text;
  return element;
}

/** One mark over a range the search has already located. */
export function markRange(
  text: string,
  start: number,
  end: number,
  colorIndex: number,
): DocumentFragment {
  const fragment = document.createDocumentFragment();

  if (start > 0) {
    fragment.appendChild(document.createTextNode(text.slice(0, start)));
  }

  fragment.appendChild(mark(text.slice(start, end), colorIndex));

  if (end < text.length) {
    fragment.appendChild(document.createTextNode(text.slice(end)));
  }

  return fragment;
}

/**
 * The stretches of `text`, written in `language`, that one term claims, in the
 * text's own positions. A term is matched against whatever text it is given:
 * its own language decides how it is searched, the text's how it is marked.
 */
function termRanges(
  text: string,
  language: SearchLanguage,
  term: SearchTerm,
  matcher: TermMatcher,
): TextRange[] {
  const claimed = matcher.rangesOf?.(term, text, language);
  if (claimed) return claimed;

  const folded = language.fold(text);
  const needle = language.fold(term.text.trim());
  const mode = matcher.modeOf(term) as MatchMode;
  return matchRanges(folded, needle, { mode, language }).map((range) =>
    language.toOriginalRange(text, range),
  );
}

/**
 * `text` quoted around the first stretch `term` claims in it, or its opening
 * when it claims none. `quoted` picks the stretch from all of them instead.
 */
export function quoteTerm(
  text: string,
  language: SearchLanguage,
  term: SearchTerm,
  matcher: TermMatcher,
  quoted?: (ranges: TextRange[]) => TextRange,
): Snippet {
  const ranges = termRanges(text, language, term, matcher);
  if (ranges.length === 0) return quoteText(text, null);
  return quoteText(text, quoted ? quoted(ranges) : ranges[0]);
}

interface Match extends TextRange {
  termIndex: number;
  /** The words translate what the term matches in another language, and are marked as such. */
  translation?: boolean;
}

/** Assumes matches are already sorted by position. */
function removeOverlappingMatches(matches: Match[]): Match[] {
  const filtered: Match[] = [];
  for (const m of matches) {
    if (filtered.length === 0 || m.start >= filtered[filtered.length - 1].end) {
      filtered.push(m);
    }
  }
  return filtered;
}

function buildHighlightedDomFragment(
  text: string,
  matches: Match[],
  terms: SearchTerm[],
): DocumentFragment {
  const fragment = document.createDocumentFragment();

  let pos = 0;
  for (const m of matches) {
    if (m.start > pos) {
      fragment.appendChild(document.createTextNode(text.slice(pos, m.start)));
    }

    fragment.appendChild(
      mark(text.slice(m.start, m.end), colorIndexAt(terms, m.termIndex), m.translation),
    );

    pos = m.end;
  }

  if (pos < text.length) {
    fragment.appendChild(document.createTextNode(text.slice(pos)));
  }

  return fragment;
}

/**
 * Every stretch of `text` that one of `terms` claims, and that lies inside one
 * of `within` when given. The terms are the ones being searched, in search
 * order, because a match names its term by position in that list.
 */
export function termMatches(
  text: string,
  language: SearchLanguage,
  terms: SearchTerm[],
  matcher: TermMatcher,
  within?: readonly TextRange[],
): Match[] {
  const inside = (range: TextRange) =>
    !within || within.some((w) => w.start <= range.start && range.end <= w.end);
  const matches: Match[] = terms.flatMap((term, termIndex) =>
    termRanges(text, language, term, matcher)
      .filter(inside)
      .map((range) => ({ ...range, termIndex })),
  );

  // Longest match first, so removeOverlappingMatches keeps it over a shorter one.
  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  return removeOverlappingMatches(matches);
}

/** What one term claims in the same item's other texts, as stretches of the text being marked. */
export type TranslationsOf = (
  claimed: (text: string, language: SearchLanguage) => TextRange[],
) => TextRange[];

/** `matches`, and between them the words that translate what each term claims elsewhere. */
function withTranslations(
  text: string,
  matches: Match[],
  terms: SearchTerm[],
  matcher: TermMatcher,
  translationsOf: TranslationsOf,
): Match[] {
  const free = terms
    .flatMap((term, termIndex) =>
      translationsOf((other, language) => termRanges(other, language, term, matcher)).map(
        (range): Match => ({ ...range, termIndex, translation: true }),
      ),
    )
    .filter((word) => !matches.some((m) => overlaps(word, m)))
    .sort((a, b) => a.start - b.start);
  const joined = joinAdjacent(
    text,
    removeOverlappingMatches(free),
    (a, b) => a.termIndex === b.termIndex,
  );
  return [...matches, ...joined].sort((a, b) => a.start - b.start);
}

/** Marks the matches, building the DOM directly rather than through innerHTML. */
export function highlightTerms(
  text: string,
  language: SearchLanguage,
  terms: SearchTerm[],
  matcher: TermMatcher,
  within?: readonly TextRange[],
  translationsOf?: TranslationsOf,
): DocumentFragment {
  const matches = termMatches(text, language, terms, matcher, within);
  return buildHighlightedDomFragment(
    text,
    translationsOf ? withTranslations(text, matches, terms, matcher, translationsOf) : matches,
    terms,
  );
}
