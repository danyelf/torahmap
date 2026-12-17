/** Characters `start` to `end` of a text. */
export interface TextRange {
  start: number;
  end: number;
}

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/**
 * Stretches of `text`, in order, with each run of them that has no word between joined into one,
 * where `together` allows.
 */
export function joinAdjacent<R extends TextRange>(
  text: string,
  ranges: readonly R[],
  together: (a: R, b: R) => boolean = () => true,
): R[] {
  const joined: R[] = [];
  for (const range of ranges) {
    const last = joined.at(-1);
    if (last && together(last, range) && !LETTER_OR_DIGIT.test(text.slice(last.end, range.start)))
      joined[joined.length - 1] = { ...last, end: range.end };
    else joined.push(range);
  }
  return joined;
}
