import { type Color, colorToCss } from '@torahmap/utils';
import './text-dating.css';
import { apart, type Overlay } from '@torahmap/kit/contracts/overlay.ts';
import type { TanakhIdentity } from '../types.ts';
import { legendCaption } from './legend.ts';
import { swatchList } from '@torahmap/kit/legend/swatchList.ts';
import { collectedMonth } from '@torahmap/kit/text/credits.ts';
import collected from '../collected.json';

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
  baseColor: Color;
}

const ERAS: EraInfo[] = [
  {
    name: 'Pre-Monarchic',
    dateRange: [1400, 1000],
    baseColor: [0.6, 0.25, 0.15], // Deep red-brown (oldest layer)
  },
  {
    name: 'Early Monarchic',
    dateRange: [1000, 722],
    baseColor: [0.75, 0.4, 0.2], // Burnt orange
  },
  {
    name: 'Late Monarchic',
    dateRange: [722, 586],
    baseColor: [0.85, 0.55, 0.25], // Bright orange
  },
  {
    name: 'Exilic',
    dateRange: [586, 538],
    baseColor: [0.85, 0.7, 0.35], // Golden yellow
  },
  {
    name: 'Persian Period',
    dateRange: [538, 331],
    baseColor: [0.75, 0.75, 0.5], // Pale gold
  },
  {
    name: 'Hellenistic',
    dateRange: [331, 164],
    baseColor: [0.8, 0.8, 0.7], // Cream/beige (newest layer)
  },
];

function getEra(dateBCE: number): EraInfo | null {
  for (const era of ERAS) {
    if (dateBCE >= era.dateRange[1] && dateBCE <= era.dateRange[0]) {
      return era;
    }
  }
  return null;
}

function getVerseColorFromDate(dateBCE: number): Color | null {
  const era = getEra(dateBCE);
  if (!era) return null;

  const [rangeStart, rangeEnd] = era.dateRange;

  // position: 0 at the era's start date, 1 at its end date
  const position = (rangeStart - dateBCE) / (rangeStart - rangeEnd);
  const shadeFactor = 0.7 + position * 0.3;

  return [
    era.baseColor[0] * shadeFactor,
    era.baseColor[1] * shadeFactor,
    era.baseColor[2] * shadeFactor,
  ];
}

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

export const textDatingOverlay: Overlay<TanakhIdentity, void, TextDatingData> = {
  id: 'text-dating',
  name: 'Text Dating',
  description:
    'The period scholars date each passage to, from before the monarchy to the ' +
    'Hellenistic era. Pin a verse to see the date and why.',
  credits: [
    {
      source: 'Wikipedia, "Dating the Bible"',
      url: 'https://en.wikipedia.org/wiki/Dating_the_Bible',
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
        return verseData ? getVerseColorFromDate(midpointBCE(verseData.d)) : null;
      }),
    };
  },

  renderLegend(container: HTMLElement) {
    const rows = swatchList(
      ERAS.map((era) => ({
        color: era.baseColor,
        name: `${era.name} (${era.dateRange[0]}-${era.dateRange[1]} BCE)`,
      })),
    );
    const legend = document.createElement('div');
    legend.className = 'text-dating-legend';
    legend.append(...rows);
    legend.insertAdjacentHTML('beforeend', legendCaption('Darker shades = later within period'));
    container.replaceChildren(legend);
  },

  summary() {
    return { swatches: apart(ERAS.map((era) => colorToCss(era.baseColor))) };
  },

  getHoverInfo(verse: TanakhIdentity, _settings, data): string | null {
    const datingInfo = getVerseDatingInfo(data, verse.book, verse.chapter, verse.verse);
    if (!datingInfo) return null;

    const dateStr = formatBceRange(datingInfo.dateRange[0], datingInfo.dateRange[1]);

    return `${datingInfo.era} (${dateStr})\n${datingInfo.note}`;
  },

  renderSidebarInfo(verse: TanakhIdentity, isPinned: boolean, _settings, data): HTMLElement | null {
    if (!isPinned) return null;

    const datingInfo = getVerseDatingInfo(data, verse.book, verse.chapter, verse.verse);
    if (!datingInfo) return null;

    const dateStr = formatBceRange(datingInfo.dateRange[0], datingInfo.dateRange[1]);

    // Parse citation links from note (format: [text](url))
    const noteHtml = datingInfo.note.replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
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
