import { describe, it, expect } from 'vitest';
import { swatchColors } from '../src/scrollytelling/swatches.ts';
import { colorSwatches, renderStoryPanel } from '../src/scrollytelling/storyPanel.ts';
import type { Overlay, OverlaySummary, ToolOnMap } from '@torahmap/kit/contracts/overlay.ts';

const tool = (summary: OverlaySummary): ToolOnMap<unknown> => ({
  tool: {
    id: 't',
    name: 'T',
    pictureFor: () => ({ colors: [] }),
    summary: () => summary,
  } as Overlay<unknown>,
  settings: undefined,
  data: undefined,
});

describe('swatchColors', () => {
  it('names each term, named square and strip end with its color', () => {
    const colors = swatchColors({
      search: tool({ terms: [{ text: 'אברם', color: 'red' }] }),
      overlay: tool({
        swatches: [[{ color: 'green', name: 'once', showName: true }], [{ color: 'gray' }]],
        strip: { gradient: '', ends: ['short', 'long'], colors: ['purple', 'yellow'] },
      }),
    });
    expect(Object.fromEntries(colors)).toEqual({
      אברם: 'red',
      once: 'green',
      short: 'purple',
      long: 'yellow',
    });
  });

  it('names nothing while the tools are off or waiting for their files', () => {
    expect(swatchColors({ search: null, overlay: null }).size).toBe(0);
  });
});

describe('colorSwatches', () => {
  it('colors the squares it has a color for and leaves the rest empty', () => {
    const [el] = renderStoryPanel(document.createElement('div'), [
      { id: 's', text: 'Short {■ short}, long {■ long}.', camera: 'initial', overlay: null },
    ]);
    colorSwatches(el, new Map([['short', 'red']]));
    const squares = [...el.querySelectorAll<HTMLElement>('.story-swatch')];
    expect(squares.map((square) => square.style.background)).toEqual(['red', '']);
  });
});
