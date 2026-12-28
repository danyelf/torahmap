// How many passages of the Babylonian Talmud cite each verse, and links to them on its map.

import type { Focus, Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { needsDrawing } from '@torahmap/kit/panel/needsDrawing.ts';
import { anchor } from '@torahmap/kit/text/links.ts';
import { verseId } from '@torahmap/link/tanakh';
import { TALMUD_OVERLAY } from '@torahmap/overlay-catalog';
import { DAVIDSON_ENGLISH, WIKISOURCE } from '@torahmap/talmud/credits.ts';
import { VERSES_FILE, type CitedVerses } from '@torahmap/talmud/data.ts';
import { segmentLink } from '@torahmap/talmud/verses.ts';
import { memoByValue } from '@torahmap/utils';
import type { TanakhIdentity } from '../types.ts';
import { citationList, type CitationRow } from './citationList.ts';
import { heatmapLegend, heatmapStrip, heatmapTo } from './heatmap.ts';

export interface TalmudData {
  verses: CitedVerses;
}

type Passages = CitedVerses['cited'][string];

const passagesOf = ({ verses }: TalmudData, { book, chapter, verse }: TanakhIdentity): Passages =>
  verses.cited[verseId(book, chapter, verse)] ?? {};

const countOf = (passages: Passages) =>
  Object.values(passages).reduce((sum, places) => sum + places.length, 0);

const heatmapFor = memoByValue(({ cited }: CitedVerses) =>
  heatmapTo(Math.max(1, ...Object.values(cited).map(countOf))),
);

/** The hovered verse if any passage cites it, else the pinned one if any does. */
const focused = (data: TalmudData, { hovered, pinned }: Focus<TanakhIdentity>) =>
  [hovered, pinned].find((verse) => verse && countOf(passagesOf(data, verse)) > 0);

/** A row per tractate, with a link to each of its passages. */
const tractateRows = ({ tractates }: CitedVerses, passages: Passages): CitationRow[] =>
  Object.entries(passages).map(([number, places]) => {
    const tractate = tractates[Number(number)];
    return {
      place: tractate,
      links: places.map((place) =>
        anchor(segmentLink(tractate, place, __LIVE__), place.replace('.', ':')),
      ),
    };
  });

export const talmudOverlay: Overlay<TanakhIdentity, void, TalmudData> = {
  ...TALMUD_OVERLAY,
  credits: [
    WIKISOURCE,
    {
      ...DAVIDSON_ENGLISH,
      note: 'The verses named in the English of the Koren Noé edition, downloaded via Sefaria.',
    },
  ],
  data: { verses: VERSES_FILE },

  pictureFor({ items, data }) {
    const { colorOf } = heatmapFor(data.verses);
    return { colors: items.map((item) => colorOf(countOf(passagesOf(data, item)))) };
  },

  renderLegend(container, _settings, data) {
    container.innerHTML = data ? heatmapLegend(heatmapFor(data.verses)) : '';
  },

  summary: (_settings, data) => ({ strip: heatmapStrip(heatmapFor(data.verses)) }),

  getHoverInfo(verse, _settings, data) {
    const count = countOf(passagesOf(data, verse));
    if (count === 0) return 'Not cited in the Babylonian Talmud';
    return `Cited in ${count} passage${count === 1 ? '' : 's'} of the Babylonian Talmud`;
  },

  renderFocus(container, hovered, pinned, _settings, data) {
    const verse = focused(data, { hovered, pinned });
    if (!verse) {
      container.replaceChildren();
      return;
    }
    if (!needsDrawing(container, [verse.id, data])) return;
    container.replaceChildren(
      citationList(
        'Where the Babylonian Talmud cites it',
        tractateRows(data.verses, passagesOf(data, verse)),
      ),
    );
  },

  getSefariaConnectionParam: () => 'Talmud',
};
