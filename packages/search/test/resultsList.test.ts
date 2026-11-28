import { describe, expect, it, vi } from 'vitest';
import { createResultsList, type ResultRow } from '../src/resultsList.ts';

const toRow =
  (tag = ''): ((n: number) => ResultRow) =>
  (n) => ({ colors: [], ref: `${tag}${n}`, snippet: document.createTextNode(''), onSelect() {} });
const numbers = (count: number) => Array.from({ length: count }, (_, i) => i);
const refs = (container: HTMLElement) =>
  [...container.querySelectorAll('.search-result .ref')].map((el) => el.textContent);

/** A container that reports itself scrolled to its bottom. */
function scrollable() {
  const container = document.createElement('div');
  for (const [name, value] of [
    ['scrollHeight', 1000],
    ['clientHeight', 300],
  ] as const)
    Object.defineProperty(container, name, { value });
  return container;
}
const scrollToBottom = (container: HTMLElement) => {
  container.scrollTop = 700;
  container.dispatchEvent(new Event('scroll'));
};

describe('the results list', () => {
  it('draws a batch of the rows, and more as the reader scrolls to the end', () => {
    const container = scrollable();
    createResultsList<number>().render(container, numbers(500), toRow());
    const first = refs(container).length;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(500);
    scrollToBottom(container);
    expect(refs(container).length).toBeGreaterThan(first);
    expect(refs(container).slice(0, 3)).toEqual(['0', '1', '2']);
  });

  it('draws everything at once when it is a short list', () => {
    const container = scrollable();
    createResultsList<number>().render(container, numbers(3), toRow());
    expect(refs(container)).toEqual(['0', '1', '2']);
  });

  it('starts over from the top when given a new list', () => {
    const container = scrollable();
    const list = createResultsList<number>();
    list.render(container, numbers(500), toRow());
    list.render(container, [7, 8], toRow());
    expect(refs(container)).toEqual(['7', '8']);
  });

  it('draws the rows already drawn again, and the batches that follow in the new way', () => {
    const container = scrollable();
    const list = createResultsList<number>();
    list.render(container, numbers(500), toRow());
    const first = refs(container).length;
    list.redraw(container, toRow('~'));
    expect(refs(container)).toHaveLength(first);
    expect(refs(container)[0]).toBe('~0');
    scrollToBottom(container);
    expect(refs(container)[first]).toBe(`~${first}`);
  });

  it('draws a dot as an outline when its place is hollow', () => {
    const container = scrollable();
    createResultsList<number>().render(container, [0], () => ({
      ...toRow()(0),
      colors: [
        [1, 0, 0],
        [0, 1, 0],
      ],
      hollow: new Set([1]),
    }));
    const [filled, hollow] = [...container.querySelectorAll<HTMLElement>('.term-dot')];
    expect(filled.style.background).not.toBe('');
    expect(hollow.style.background).toBe('');
    expect(hollow.style.boxShadow).not.toBe('');
  });
});

describe('the results list from the keyboard', () => {
  /** A list in the page, whose rows record what they were asked to show. */
  function keyed(count: number) {
    const container = scrollable();
    document.body.replaceChildren(container);
    const shown: number[] = [];
    const list = createResultsList<number>();
    const rowOf = (n: number): ResultRow => ({ ...toRow()(n), onSelect: () => shown.push(n) });
    list.render(container, numbers(count), rowOf);
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    const focused = () => document.activeElement?.querySelector('.ref')?.textContent;
    return { container, list, rowOf, shown, press, focused };
  }

  it('is one stop in the tab order, at the first row', () => {
    const { container } = keyed(3);
    const stops = [...container.querySelectorAll<HTMLElement>('.search-result')].map(
      (row) => row.tabIndex,
    );
    expect(stops).toEqual([0, -1, -1]);
  });

  it('walks the rows with the arrows, showing each one', () => {
    const { container, list, shown, press, focused } = keyed(3);
    expect(list.enter(container, () => {})).toBe(true);
    press('ArrowDown');
    press('ArrowDown');
    press('ArrowDown');
    press('ArrowUp');
    expect(focused()).toBe('1');
    expect(shown).toEqual([0, 1, 2, 1]);
    expect(container.querySelectorAll('.search-result[tabindex="0"]')).toHaveLength(1);
  });

  it('draws the next batch when ↓ reaches the last row drawn', () => {
    const { container, list, press } = keyed(500);
    list.enter(container, () => {});
    const drawn = refs(container).length;
    for (let i = 0; i < drawn; i++) press('ArrowDown');
    expect(refs(container).length).toBeGreaterThan(drawn);
    expect(document.activeElement?.querySelector('.ref')?.textContent).toBe(String(drawn));
  });

  it('shows a row on Enter, as a click does', () => {
    const { container, list, shown, press } = keyed(3);
    list.enter(container, () => {});
    shown.length = 0;
    press('Enter');
    expect(shown).toEqual([0]);
  });

  it('keeps focus on its row when drawn again', () => {
    const { container, list, rowOf, press, focused } = keyed(3);
    list.enter(container, () => {});
    press('ArrowDown');
    list.redraw(container, rowOf);
    expect(focused()).toBe('1');
  });

  it('goes back on ↑ from the first row', () => {
    const { container, list, press } = keyed(3);
    const back = vi.fn();
    list.enter(container, back);
    press('ArrowDown');
    press('ArrowUp');
    expect(back).not.toHaveBeenCalled();
    press('ArrowUp');
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('has nothing to enter when empty', () => {
    const { container, list } = keyed(0);
    expect(list.enter(container, () => {})).toBe(false);
  });
});
