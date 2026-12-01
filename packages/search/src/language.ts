import type { TextRange } from '@torahmap/utils';

/** How text in one language is compared with what a reader types. */
export interface SearchLanguage {
  /** The key an item's text in this language is given under, e.g. 'he'. */
  readonly id: string;
  /** Written right to left. */
  readonly rtl: boolean;
  /** Does a typed term belong to this language? The last language a text lists takes the rest. */
  claims(term: string): boolean;
  /** What a typed or pasted term keeps of itself, e.g. Hebrew without its points. */
  clean?(typed: string): string;
  /** The spelling text is compared under. */
  fold(text: string): string;
  /** Where a stretch of folded text falls in the text it came from. */
  toOriginalRange(text: string, folded: TextRange): TextRange;
  /** Each stretch of folded `haystack` where folded `needle` stands as whole words. */
  wholeWords(haystack: string, needle: string, limit: number): TextRange[];
  /** Each stretch of folded `haystack` where folded `needle` stands, inside words or not. Without it, the needle as written. */
  substrings?(haystack: string, needle: string, limit: number): TextRange[];
}
