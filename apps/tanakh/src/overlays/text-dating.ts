import { colorToCss } from '@torahmap/utils';
import './text-dating.css';
import { apart, type Overlay } from '@torahmap/kit/contracts/overlay.ts';
import type { TanakhIdentity } from '../types.ts';
import { legendCaption } from './legend.ts';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import collected from '../collected.json';
import { TEXT_DATING } from '@torahmap/overlay-catalog';
import { ERAS, TEXT_DATING_FILE, type TextDatingFile } from './text-dating/data.ts';

export interface TextDatingData {
  dates: TextDatingFile;
}

/** A note's citation, `[text](url)`. */
const CITATION = /\[([^\]]+)\]\(([^)]+)\)/g;

function getDating(data: TextDatingData, { book, chapter, verse }: TanakhIdentity) {
  const placing = data.dates.books[book]?.[chapter - 1]?.[verse - 1];
  const era = ERAS.find(({ id }) => id === placing?.e);
  return placing && era ? { era, note: data.dates.notes[placing.n] } : null;
}

const SOURCE = {
  name: 'Wikipedia, "Dating the Bible"',
  label: 'Wikipedia: Dating the Bible',
  url: 'https://en.wikipedia.org/wiki/Dating_the_Bible',
};

export const textDatingOverlay: Overlay<TanakhIdentity, void, TextDatingData> = {
  ...TEXT_DATING,
  credits: [
    {
      source: SOURCE.name,
      url: SOURCE.url,
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      collected: collectedMonth(collected['text-dating-wikipedia']),
    },
  ],

  data: { dates: TEXT_DATING_FILE },

  pictureFor({ items, data }) {
    return {
      colors: items.map((item) => getDating(data, item)?.era.color ?? null),
    };
  },

  renderLegend(container: HTMLElement) {
    const rows = swatchList(
      ERAS.map((era) => ({
        color: era.color,
        name: `${era.name} (${era.yearsBCE[0]}-${era.yearsBCE[1]} BCE)`,
      })),
    );
    const legend = document.createElement('div');
    legend.className = 'text-dating-legend';
    legend.append(...rows);
    legend.insertAdjacentHTML(
      'beforeend',
      legendCaption(
        `According to <a href="${SOURCE.url}" target="_blank" rel="noopener">${SOURCE.label}</a>`,
      ),
    );
    container.replaceChildren(legend);
  },

  summary() {
    return { swatches: apart(ERAS.map((era) => colorToCss(era.color))) };
  },

  getHoverInfo(verse: TanakhIdentity, _settings, data): string | null {
    const dating = getDating(data, verse);
    if (!dating) return null;

    return `${dating.era.name}\n${dating.note.replace(CITATION, '').trim()}`;
  },

  renderSidebarInfo(verse: TanakhIdentity, isPinned: boolean, _settings, data): HTMLElement | null {
    if (!isPinned) return null;

    const dating = getDating(data, verse);
    if (!dating) return null;

    const noteHtml = dating.note.replace(
      CITATION,
      '<a href="$2" target="_blank" rel="noopener">$1</a>',
    );

    const container = document.createElement('div');
    container.innerHTML = `
      <strong>${dating.era.name}</strong>
      <br>${noteHtml}
    `;
    return container;
  },
};
