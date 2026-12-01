// What counts as a match, for both the search that finds items and the
// highlighter that marks them.
import { escapeForRegex, type TextRange } from '@torahmap/utils';
import type { SearchLanguage } from './language.ts';

export type MatchMode = 'substring' | 'word';

/**
 * Where `needle` sits in `haystack`, both already folded by the language.
 *
 * The search index stores its text folded, and folding it again for each of
 * 23,000 verses costs twenty times what the search itself does. So the rule
 * lives here and the folding is the caller's, done once.
 *
 * `limit` stops the scan early, for callers that only need to know whether
 * there is a match at all.
 */
export function matchRanges(
  haystack: string,
  needle: string,
  options: { mode: MatchMode; language: SearchLanguage; limit?: number },
): TextRange[] {
  const { mode, language, limit = Infinity } = options;
  if (needle.length === 0 || limit <= 0) return [];
  if (mode === 'word') return language.wholeWords(haystack, needle, limit);
  if (/\s/.test(needle)) return spacedRanges(haystack, needle, limit);

  const ranges: TextRange[] = [];
  let from = 0;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) break;
    ranges.push({ start: at, end: at + needle.length });
    if (ranges.length >= limit) break;
    from = at + 1;
  }
  return ranges;
}

// A search asks with the same term for every item; building the pattern each time doubles its cost.
let spaced: { needle: string; pattern: RegExp } | null = null;

/**
 * A substring whose spaces each match any run of space. Folding writes a
 * separator as a space, so the verse's space, paseq, space is three of them
 * where the reader typed one, or typed a paseq where the verse has a space.
 */
function spacedRanges(haystack: string, needle: string, limit: number): TextRange[] {
  if (spaced?.needle !== needle) {
    const source = needle.split(/\s+/).map(escapeForRegex).join('\\s+');
    spaced = { needle, pattern: new RegExp(source, 'g') };
  }
  const { pattern } = spaced;
  const ranges: TextRange[] = [];
  pattern.lastIndex = 0;
  let match;
  while ((match = pattern.exec(haystack)) !== null) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
    if (ranges.length >= limit) break;
    pattern.lastIndex = match.index + 1;
  }
  return ranges;
}
