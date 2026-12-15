import { type Color, type ColorStop, scale, SQRT, type Scale, memoByValue } from '@torahmap/utils';
import './verse-length.css';
import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import type { TanakhIdentity, TanakhLayout } from '../types.ts';
import { verseId } from '@torahmap/link/tanakh';
import { TEXTS_FILE, type VerseTexts } from '../verseTexts.ts';
import { wordsRead } from '../search/dictionary.ts';
import { axisStrip, legendCaption, renderAxis } from './legend.ts';
import { VERSE_LENGTH } from '@torahmap/overlay-catalog';
import { NO_DATA } from './colors.ts';

// Perceptually uniform and colorblind-friendly: purple -> pink -> orange -> yellow.
const PLASMA_STOPS: ColorStop[] = [
  { t: 0.0, color: [13 / 255, 8 / 255, 135 / 255] }, // dark purple
  { t: 0.25, color: [126 / 255, 3 / 255, 168 / 255] }, // magenta
  { t: 0.5, color: [204 / 255, 71 / 255, 120 / 255] }, // pink/red
  { t: 0.75, color: [248 / 255, 149 / 255, 64 / 255] }, // orange
  { t: 1.0, color: [240 / 255, 249 / 255, 33 / 255] }, // yellow
];

// The words for the low and high ends, on the legend card and in the legend.
const ENDS: [low: string, high: string] = ['short', 'long'];

export interface VerseLengthData {
  texts: VerseTexts;
}

interface WordCounts {
  byVerse: Map<string, number>;
  min: number;
  max: number;
  /**
   * The 10th and 90th percentile lengths, which "short" and "long" name: 90% of verses sit in the
   * lower 60% of the scale, so its own ends are colors the map hardly shows.
   */
  typical: [low: number, high: number];
  scale: Scale;
}

/**
 * Every verse's word count, the range of the non-empty ones and their color
 * scale, once per data value. The scale is square root, so that a few very long
 * verses don't compress everything else toward one end of the palette.
 */
const wordCountsOf = memoByValue(({ texts }: VerseLengthData): WordCounts => {
  const byVerse = new Map<string, number>();
  const lengths: number[] = [];
  for (const book in texts) {
    for (const chapter in texts[book]) {
      for (const verse in texts[book][chapter]) {
        const wordCount = wordsRead(texts[book][chapter][verse].he).length;
        byVerse.set(verseId(book, parseInt(chapter), parseInt(verse)), wordCount);
        if (wordCount > 0) lengths.push(wordCount);
      }
    }
  }
  lengths.sort((a, b) => a - b);
  const at = (fraction: number) => lengths[Math.floor(fraction * (lengths.length - 1))] ?? 0;
  const [min, max] = [at(0), at(1)];
  return {
    byVerse,
    min,
    max,
    typical: [at(0.1), at(0.9)],
    scale: scale(min, max, SQRT, PLASMA_STOPS),
  };
});

function wordCountAt(data: VerseLengthData, verse: TanakhLayout): number | undefined {
  return wordCountsOf(data).byVerse.get(verse.id);
}

function verseColorAt(data: VerseLengthData, verse: TanakhLayout): Color | null {
  const wordCount = wordCountAt(data, verse);
  if (wordCount === undefined || wordCount === 0) return NO_DATA;
  return wordCountsOf(data).scale.colorOf(wordCount);
}

export const verseLengthOverlay: Overlay<TanakhIdentity, void, VerseLengthData> = {
  ...VERSE_LENGTH,
  data: { texts: TEXTS_FILE },

  prebuild(data) {
    wordCountsOf(data);
  },

  pictureFor({ items, data }) {
    return { colors: items.map((item) => verseColorAt(data, item)) };
  },

  renderLegend(container, _settings, data) {
    if (!data) {
      container.innerHTML = '';
      return;
    }
    const counts = wordCountsOf(data);
    const paletteName = 'Plasma';
    const lowColor = 'Purple';
    const highColor = 'Orange/yellow';

    container.innerHTML = `
      ${renderAxis(counts.scale, [counts.min, counts.max], (n) => `${n} words`)}
      ${legendCaption(`${lowColor} = ${ENDS[0]} verses`)}
      ${legendCaption(`${highColor} = ${ENDS[1]} verses`)}
      ${legendCaption(`Square root scale · ${paletteName} palette`)}
    `;
  },

  summary(_settings, data) {
    const { scale, typical } = wordCountsOf(data);
    return { strip: axisStrip(scale, ENDS, typical) };
  },

  getHoverInfo(verse, _settings, data) {
    const wordCount = wordCountAt(data, verse);

    if (wordCount === undefined) return null;

    const plural = wordCount === 1 ? 'word' : 'words';
    return `${wordCount} ${plural}`;
  },

  renderSidebarInfo(verse, _isPinned, _settings, data) {
    const wordCount = wordCountAt(data, verse);

    if (wordCount === undefined) return null;

    const plural = wordCount === 1 ? 'word' : 'words';

    const div = document.createElement('div');
    div.className = 'verse-length-info';

    const label = document.createElement('div');
    label.className = 'verse-length-label';
    label.textContent = 'Verse Length:';

    const value = document.createElement('div');
    value.className = 'verse-length-value';
    value.textContent = `${wordCount} ${plural}`;

    div.appendChild(label);
    div.appendChild(value);

    return div;
  },
};
