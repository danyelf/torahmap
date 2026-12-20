// Lines for directed references between squares, for an overlay that shows one group's at a time:
// an article, a chapter, a book.

import type { Color } from '@torahmap/utils';
import { groupBoxes, squareCenter } from './geometry.ts';
import type { GrownPointer, Pointer } from './pointers.ts';
import type { MapItem } from './types.ts';

export interface GroupLineColors {
  /** A line from the group to a square outside it. */
  out: Color;
  /** A line into the group from a square outside it. */
  into: Color;
  /** An arc between two rows of the group. */
  within: Color;
}

export interface GroupLines {
  pointers: Pointer[];
  /** The lines that grow while `group` is focused. */
  grownFor(group: string): GrownPointer[];
}

// How deep an arc between two rows of one group bows, against the usual slight bow: deep enough
// that a short one shows as a loop beside the group.
const ROW_ARC_BOW = 3;
// Map units left of a group's squares that its arcs start and end.
const ROW_ARC_INSET = 1;

/**
 * Every line shows only while grown, and grows from the square that cites to the square cited.
 * A reference between two groups draws the same curve for either: out of the focused group it
 * fades in, into it it stops short of the group's box in an arrowhead, so lines do not crowd the
 * group. References inside one group draw an arc on its left from row to row, one per pair of
 * rows, arrowhead at the cited row. A reference from or to a square of no group draws nothing.
 */
export function groupLines<I extends MapItem>(
  items: readonly I[],
  groupOf: (item: I) => string | null,
  refs: readonly (readonly [citing: string, cited: string])[],
  colors: GroupLineColors,
): GroupLines {
  const byId = new Map(items.map((item) => [item.id, item]));
  const boxes = groupBoxes(items, groupOf);
  const ends = refs.flatMap(([citing, cited]) => {
    const [from, to] = [byId.get(citing), byId.get(cited)];
    const [fromGroup, toGroup] = [from && groupOf(from), to && groupOf(to)];
    return from && to && fromGroup != null && toGroup != null
      ? [{ from, to, fromGroup, toGroup }]
      : [];
  });
  const pointers: Pointer[] = [];
  const grows = new Map<string, number[]>();
  const add = (group: string, pointer: Pointer) => {
    grows.set(group, [...(grows.get(group) ?? []), pointers.length]);
    pointers.push({ ...pointer, reach: 1 });
  };
  for (const { from, to, fromGroup, toGroup } of ends) {
    if (fromGroup === toGroup) continue;
    const line = { from: squareCenter(from), to: squareCenter(to), bow: 1 };
    add(fromGroup, { ...line, color: colors.out, fadesIn: true });
    const box = boxes.get(toGroup)!;
    add(toGroup, { ...line, color: colors.into, stopsShortOf: box, arrowAtEnd: true });
  }
  const arcs = new Set<string>();
  for (const { from, to, fromGroup, toGroup } of ends) {
    const key = `${fromGroup} ${from.y} ${to.y}`;
    if (fromGroup !== toGroup || from.y === to.y || arcs.has(key)) continue;
    arcs.add(key);
    const x = boxes.get(fromGroup)!.left - ROW_ARC_INSET;
    add(fromGroup, {
      from: { x, y: squareCenter(from).y },
      to: { x, y: squareCenter(to).y },
      color: colors.within,
      bow: from.y < to.y ? -ROW_ARC_BOW : ROW_ARC_BOW,
      arrowAtEnd: true,
    });
  }
  return {
    pointers,
    grownFor: (group) => (grows.get(group) ?? []).map((index) => ({ index, opacity: 1 })),
  };
}
