// What a square's popup shows from its text, and what it reports when a word in it is clicked.

import type { MapItem } from '@torahmap/engine';
import type { TextRange } from '@torahmap/utils';
import type { TextLink, TextReference } from '../text/links.ts';
import type { TextStyle } from '../text/styles.ts';

/** A click on a word in the popup's Hebrew text. */
export interface WordClick<I extends MapItem = MapItem> {
  /** The word exactly as displayed, points and all. */
  text: string;
  /** Its position among the square's words. */
  index: number;
  /** The square's Hebrew, the text `index` counts in. */
  hebrew: string;
  item: I;
  /** The span that was clicked, for anchoring a popover. */
  element: HTMLElement;
  /** Focuses the word as the popup is drawn now; drawing it again replaces `element`. */
  refocus(): void;
}

/** What a square's popup says, from its text. The Hebrew and English are empty while its file is not in, or does not hold it. */
export interface PopupText {
  ref: string;
  /** Drawn under the heading. */
  refDetail?: Node;
  hebrew: string;
  english: string;
  link: string;
  /** Stretches of the Hebrew that link elsewhere, opened in a new window. */
  hebrewLinks?: readonly TextLink[];
  /** Links shown as labels at points in the Hebrew, outside its words. */
  hebrewReferences?: readonly TextReference[];
  /** Stretches of the English that link elsewhere, opened in a new window. */
  englishLinks?: readonly TextLink[];
  /** Stretches of the English in bold, italic or small caps. */
  englishStyles?: readonly TextStyle[];
  /** The stretches of the English that search reads, and so marks; all of it when absent. */
  englishSearched?: readonly TextRange[];
}
