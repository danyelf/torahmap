// Stretches of a text marked whole, each <mark> with its own class.

import type { TextRange } from '@torahmap/utils';

export interface MarkedRange extends TextRange {
  mark: string;
}

/** `text` with each range, in order and not overlapping, wrapped in a <mark> of its class. */
export function markRanges(text: string, ranges: readonly MarkedRange[]): DocumentFragment {
  const fragment = document.createDocumentFragment();
  let at = 0;
  for (const { start, end, mark: className } of ranges) {
    const mark = document.createElement('mark');
    mark.className = className;
    mark.textContent = text.slice(start, end);
    fragment.append(text.slice(at, start), mark);
    at = end;
  }
  fragment.append(text.slice(at));
  return fragment;
}
