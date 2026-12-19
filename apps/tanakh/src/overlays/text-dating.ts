import { type Color, colorToCss } from '@torahmap/utils';
import './text-dating.css';
import { apart, type Overlay } from '@torahmap/kit/contracts/overlay.ts';
import type { TanakhIdentity } from '../types.ts';
import { legendCaption } from './legend.ts';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import collected from '../collected.json';
import { TEXT_DATING } from '@torahmap/overlay-catalog';

interface TextDatingFile {
  notes: string[];
  books: {
    [book: string]: Array<Array<{ d: [number, number]; n: number } | null>>;
  };
}

export interface TextDatingData {
  dates: TextDatingFile;
}

interface EraInfo {
  name: string;
  dateRange: [number, number]; // [start BCE, end BCE]
  color: Color;
}

/** Warm to cool, oldest to newest: neighbouring eras differ in hue, so a passage of one era stands out among another's. */
const ERAS: EraInfo[] = [
  { name: 'Pre-Monarchic', dateRange: [1400, 1000], color: [0.9, 0.26, 0.2] },
  { name: 'Early Monarchic', dateRange: [1000, 722], color: [0.96, 0.56, 0.18] },
  { name: 'Late Monarchic', dateRange: [722, 586], color: [0.93, 0.82, 0.26] },
  { name: 'Exilic', dateRange: [586, 538], color: [0.45, 0.77, 0.36] },
  { name: 'Persian Period', dateRange: [538, 331], color: [0.32, 0.62, 0.88] },
  { name: 'Hellenistic', dateRange: [331, 164], color: [0.68, 0.52, 0.92] },
];

function getEra(dateBCE: number): EraInfo | null {
  for (const era of ERAS) {
    if (dateBCE >= era.dateRange[1] && dateBCE <= era.dateRange[0]) {
      return era;
    }
  }
  return null;
}

/** A note's citation, `[text](url)`. */
const CITATION = /\[([^\]]+)\]\(([^)]+)\)/g;

/** The middle of a verse's date range, as a positive BCE year. */
function midpointBCE([startBCE, endBCE]: [number, number]): number {
  return Math.abs((startBCE + endBCE) / 2);
}

/** "~500 BCE" for a single date, "500-400 BCE" for a range. Takes positive BCE numbers. */
function formatBceRange(startBCE: number, endBCE: number): string {
  return startBCE === endBCE ? `~${startBCE} BCE` : `${startBCE}-${endBCE} BCE`;
}

function getVerseData(
  data: TextDatingData,
  verse: TanakhIdentity,
): { d: [number, number]; n: number } | null {
  const bookData = data.dates.books[verse.book];
  if (!bookData) return null;

  const chapterData = bookData[verse.chapter - 1];
  if (!chapterData) return null;

  const verseData = chapterData[verse.verse - 1];
  return verseData || null;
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

  data: { dates: 'text-dating.json' },

  pictureFor({ items, data }) {
    return {
      colors: items.map((item) => {
        const verseData = getVerseData(data, item);
        return verseData ? (getEra(midpointBCE(verseData.d))?.color ?? null) : null;
      }),
    };
  },

  renderLegend(container: HTMLElement) {
    const rows = swatchList(
      ERAS.map((era) => ({
        color: era.color,
        name: `${era.name} (${era.dateRange[0]}-${era.dateRange[1]} BCE)`,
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
    const datingInfo = getVerseDatingInfo(data, verse.book, verse.chapter, verse.verse);
    if (!datingInfo) return null;

    const dateStr = formatBceRange(datingInfo.dateRange[0], datingInfo.dateRange[1]);

    const note = datingInfo.note.replace(CITATION, '').trim();
    return `${datingInfo.era} (${dateStr})\n${note}`;
  },

  renderSidebarInfo(verse: TanakhIdentity, isPinned: boolean, _settings, data): HTMLElement | null {
    if (!isPinned) return null;

    const datingInfo = getVerseDatingInfo(data, verse.book, verse.chapter, verse.verse);
    if (!datingInfo) return null;

    const dateStr = formatBceRange(datingInfo.dateRange[0], datingInfo.dateRange[1]);

    const noteHtml = datingInfo.note.replace(
      CITATION,
      '<a href="$2" target="_blank" rel="noopener">$1</a>',
    );

    const container = document.createElement('div');
    container.innerHTML = `
      <strong>${datingInfo.era}</strong> (${dateStr})
      <br>${noteHtml}
    `;
    return container;
  },
};

export interface VerseDatingInfo {
  era: string;
  eraDateRange: [number, number];
  dateRange: [number, number];
  note: string;
}

export function getVerseDatingInfo(
  data: TextDatingData,
  book: string,
  chapter: number,
  verse: number,
): VerseDatingInfo | null {
  const verseData = getVerseData(data, { book, chapter, verse });
  if (!verseData) return null;

  const [startBCE, endBCE] = verseData.d;
  const era = getEra(midpointBCE(verseData.d));

  if (!era) return null;

  return {
    era: era.name,
    eraDateRange: era.dateRange,
    dateRange: [Math.abs(startBCE), Math.abs(endBCE)],
    note: data.dates.notes[verseData.n],
  };
}
