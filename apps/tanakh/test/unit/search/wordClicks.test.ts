import { describe, it, expect, vi } from 'vitest';
import { listenForWordClicks, type WordClickHost } from '../../../src/search/wordClicks.ts';

describe('listenForWordClicks', () => {
  it('listens through the shell it is handed', () => {
    const onWordClick = vi.fn();
    const host = {
      loaded: () => new Map(),
      searchSettings: () => ({}),
      changeSearch: vi.fn(),
      holdPopup: () => () => {},
      onWordClick,
    } as unknown as WordClickHost;

    listenForWordClicks(host);

    expect(onWordClick).toHaveBeenCalledWith(expect.any(Function));
  });
});
