// What counts as a match, for both the search that finds items and the
// highlighter that marks them.
import type { TextRange } from '@torahmap/utils';
import type { SearchLanguage } from './language.ts';

export type MatchMode = 'substring' | 'word';

/** A term is text a reader typed, so it can hold anything a regex reads. */
export function escapeForRegex(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Between two words, folded text can hold more than a space: a paseq folds to a
// space beside the two around it, and a written and read form sit in brackets.
const SPACE_INSIDE = /(?<=\S)\s+(?=\S)/;

// A search asks with the same term for every item; building its pattern each
// time would cost more than the search.
let built: { needle: string; pattern: RegExp } | null = null;

/** `needle` with each space inside it standing for any run of characters that are not letters or digits. */
function spacedPattern(needle: string): RegExp {
  if (built?.needle !== needle) {
    const source = escapeForRegex(needle).split(SPACE_INSIDE).join('[^\\p{L}\\p{N}]+');
    built = { needle, pattern: new RegExp(source, 'gu') };
  }
  return built.pattern;
}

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

  const ranges: TextRange[] = [];
  if (!SPACE_INSIDE.test(needle)) {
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

  const pattern = spacedPattern(needle);
  pattern.lastIndex = 0;
  for (let match; (match = pattern.exec(haystack)) !== null;) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
    if (ranges.length >= limit) break;
    pattern.lastIndex = match.index + 1;
  }
  return ranges;
}
