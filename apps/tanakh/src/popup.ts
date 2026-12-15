// What the Tanakh's popup says of a verse.

import { sefariaUrl } from '@torahmap/utils';
import { verseRef } from '@torahmap/link/tanakh';
import type { Loaded } from '@torahmap/kit/data/files.ts';
import type { TanakhTool } from './overlays/index.ts';
import type { PopupText } from '@torahmap/kit/contracts/popupText.ts';
import type { TextStyle } from '@torahmap/kit/text/styles.ts';
import type { TanakhLayout } from './types.ts';
import { getVerseText, textsFrom } from './verseTexts.ts';

/** Opens Sefaria to the overlay's connection type, or to all of them. */
export function getSefariaUrl(verse: TanakhLayout, overlay: TanakhTool | null): string {
  const param =
    overlay?.tool.getSefariaConnectionParam?.(verse, overlay.settings, overlay.data) ?? 'all';
  return `${sefariaUrl(verse.book, [verse.chapter, verse.verse])}?with=${encodeURIComponent(param)}`;
}

/**
 * The letters after the first of each all-capital word. In this edition every such word was a
 * small-caps run in the source: the divine name (GOD, ETERNAL) and the writing on the wall in
 * Daniel 5, and the bundler accepts no other edition.
 */
export function smallCapsStretches(english: string): TextStyle[] {
  return [...english.matchAll(/\b[A-Z]{2,}\b/g)].map((word) => ({
    start: word.index + 1,
    end: word.index + word[0].length,
    style: 'smallCaps',
  }));
}

export function popupText(
  verse: TanakhLayout,
  loaded: Loaded,
  overlay: TanakhTool | null,
): PopupText {
  const texts = textsFrom(loaded);
  const text = texts && getVerseText(texts, verse.book, verse.chapter, verse.verse);
  const english = text?.en ?? '';
  return {
    ref: verseRef(verse),
    hebrew: text?.he ?? '',
    english,
    englishStyles: smallCapsStretches(english),
    link: getSefariaUrl(verse, overlay),
  };
}
