// The per-word parse lands after the rest of search's files, and marks a word
// better than its spelling: the results already listed are quoted again, in
// place, so the reader keeps their place in the list.
import { afterEach, describe, expect, it } from 'vitest';
import { searchTool } from '../../../src/search/index';
import { addTerm } from '@torahmap/search';
import { realSearchData } from '../../helpers/searchData';

const { files } = realSearchData();

/** The marked word of the listed verse whose reference ends with `ref`. */
function markIn(container: HTMLElement, ref: string): string | null {
  const row = [...container.querySelectorAll('.search-result')].find((r) =>
    r.querySelector('.ref')!.textContent!.endsWith(ref),
  );
  return row?.querySelector('mark')?.textContent ?? null;
}

describe('requoting the search results', () => {
  afterEach(() => searchTool.destroy?.());

  it('marks by the parse once it lands, keeping the list where the reader scrolled it', () => {
    const container = document.createElement('div');
    // Genesis 19:28 has both עַל and עָלָה; only the parse tells them apart.
    const settings = { terms: addTerm([], 'עלה') };
    searchTool.renderControls!(
      container,
      settings,
      () => {},
      { ...files, parse: null },
      () => {},
    );
    expect(markIn(container, '19:28')).toBe('עַל');
    const list = container.querySelector('#search-results')!;
    list.scrollTop = 120;

    searchTool.renderControls!(
      container,
      settings,
      () => {},
      files,
      () => {},
    );

    expect(markIn(container, '19:28')).toBe('עָלָה֙');
    expect(list.scrollTop).toBe(120);
  });

  it('lists the results again when the parse changes which verses are found', () => {
    const container = document.createElement('div');
    // Without the parse, the בן of בֶּן־עַמִּי in Genesis 19:38 is "son"; the parse files it under the name.
    const settings = { terms: addTerm([], 'שמו בן') };
    searchTool.renderControls!(
      container,
      settings,
      () => {},
      { ...files, parse: null },
      () => {},
    );
    expect(markIn(container, '19:38')).not.toBeNull();

    searchTool.renderControls!(
      container,
      settings,
      () => {},
      files,
      () => {},
    );

    const refs = [...container.querySelectorAll('.search-result .ref')].map((r) => r.textContent);
    expect(refs.some((ref) => ref!.endsWith('19:38'))).toBe(false);
  });
});
