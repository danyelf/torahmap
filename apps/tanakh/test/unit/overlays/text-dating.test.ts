import { beforeEach, describe, expect, it } from 'vitest';

import { createVerse } from '../../helpers/fixtures';
import { hostOverlay, type OverlayHost } from '../../helpers/overlayHost';
import {
  textDatingOverlay as overlay,
  type TextDatingData,
} from '../../../src/overlays/text-dating';
import { ERAS } from '../../../src/overlays/text-dating/data';

const URL = 'https://example.org/dating';

// Genesis 1 has one verse of each era, then one with no dating.
const dates: TextDatingData['dates'] = {
  notes: [`Cited note. [Source](${URL})`, 'Plain note.'],
  books: { Genesis: [[...ERAS.map(({ id }, i) => ({ e: id, n: i === 0 ? 0 : 1 })), null]] },
};
const verseAt = (verse: number, chapter = 1, book = 'Genesis') =>
  createVerse({ book, chapter, verse });

describe('Text Dating Overlay', () => {
  let host: OverlayHost<void, TextDatingData>;

  beforeEach(() => {
    host = hostOverlay(overlay, { dates });
  });

  it('colors and labels each verse by the era in its data', () => {
    ERAS.forEach((era, i) => {
      expect(host.getItemColor(verseAt(i + 1))).toEqual(era.color);
      expect(host.getHoverInfo(verseAt(i + 1))).toContain(era.name);
    });
  });

  it('gives each era a color of its own', () => {
    expect(new Set(ERAS.map(({ color }) => color.join())).size).toBe(ERAS.length);
  });

  it.each([
    ['verse', verseAt(ERAS.length + 1)],
    ['verse past the chapter’s end', verseAt(999)],
    ['chapter', verseAt(1, 50)],
    ['book', verseAt(1, 1, 'UnknownBook')],
  ])('shows nothing for a %s with no dating', (_, verse) => {
    expect(host.getItemColor(verse)).toBeNull();
    expect(host.getHoverInfo(verse)).toBeNull();
  });

  it('shows the note under the era, its citation left out of the hover', () => {
    expect(host.getHoverInfo(verseAt(1))).toBe(`${ERAS[0].name}\nCited note.`);
  });

  it('links the citation in the pinned popup', () => {
    const popup = overlay.renderSidebarInfo!(verseAt(1), true, undefined, { dates });
    expect(popup?.textContent).toContain('Cited note.');
    expect(popup?.querySelector('a')?.getAttribute('href')).toBe(URL);
  });

  it('has a swatch in the legend for every era', () => {
    const container = document.createElement('div');
    host.renderLegend(container);
    expect(container.querySelectorAll('.swatch')).toHaveLength(ERAS.length);
  });
});
