import type { TextRange } from '@torahmap/utils';
import { wrapRuns } from './textRuns.ts';

/** A stretch of a text in bold, italic or small caps. Stretches of different styles may overlap. */
export interface TextStyle extends TextRange {
  style: 'bold' | 'italic' | 'smallCaps';
}

const BIT = { bold: 1, italic: 2, smallCaps: 4 } as const;

/** Innermost first, so bold wraps italic, which wraps small caps. */
const ELEMENTS = [
  [BIT.smallCaps, () => Object.assign(document.createElement('span'), { className: 'small-caps' })],
  [BIT.italic, () => document.createElement('i')],
  [BIT.bold, () => document.createElement('b')],
] as const;

/** A run in the elements for each of its styles. */
function styled(bits: number, run: string): Node {
  let node: Node = document.createTextNode(run);
  for (const [bit, create] of ELEMENTS) {
    if (!(bits & bit)) continue;
    const element = create();
    element.append(node);
    node = element;
  }
  return node;
}

/** `fragment` with each styled stretch of `text` wrapped for its style, over whatever marks it has. */
export function styleStretches(
  fragment: DocumentFragment,
  text: string,
  styles: readonly TextStyle[],
): DocumentFragment {
  if (styles.length === 0) return fragment;
  const bits = new Uint8Array(text.length);
  for (const { start, end, style } of styles) {
    for (let i = start; i < end; i++) bits[i] |= BIT[style];
  }
  return wrapRuns(fragment, text, (offset) => bits[offset] || null, styled);
}
