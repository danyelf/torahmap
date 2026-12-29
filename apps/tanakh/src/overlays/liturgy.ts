// How many times the liturgy map's five days quote each verse, and links to where.

import { append } from '@torahmap/kit/text/append.ts';
import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { anchor } from '@torahmap/kit/text/links.ts';
import { verseRef } from '@torahmap/link/tanakh';
import { animationLinks } from '@torahmap/liturgy/animated/animationLinks.ts';
import {
  animationFiles,
  ANIMATIONS,
  type AnimationFiles,
} from '@torahmap/liturgy/animated/animations.ts';
import { VERSES_FILE, type QuotedVerses } from '@torahmap/liturgy/data.ts';
import { dayName } from '@torahmap/liturgy/days.ts';
import { quoteLink } from '@torahmap/liturgy/dayLink.ts';
import { liturgySite } from '@torahmap/liturgy/site.ts';
import { LITURGY_OVERLAY } from '@torahmap/overlay-catalog';
import { memoByValue } from '@torahmap/utils';
import type { TanakhIdentity } from '../types.ts';
import { dayMenu } from './dayMenu.ts';
import { heatmapLegend, heatmapStrip, heatmapTo } from './heatmap.ts';

export interface LiturgyData extends AnimationFiles {
  verses: QuotedVerses;
}

type Quotes = QuotedVerses['quoted'][string];

const timesIn = (quotes: Quotes) => quotes.reduce((sum, [, times]) => sum + times, 0);

const heatmapFor = memoByValue(({ quoted }: QuotedVerses) =>
  heatmapTo(Math.max(1, ...Object.values(quoted).map(timesIn))),
);

const quotesOf = ({ verses }: LiturgyData, verse: TanakhIdentity): Quotes =>
  verses.quoted[verseRef(verse)] ?? [];

export const liturgyOverlay: Overlay<TanakhIdentity, void, LiturgyData> = {
  ...LITURGY_OVERLAY,
  credits: liturgySite.credits,
  data: { verses: VERSES_FILE, ...animationFiles(ANIMATIONS) },

  pictureFor({ items, data }) {
    const { colorOf } = heatmapFor(data.verses);
    return { colors: items.map((item) => colorOf(timesIn(quotesOf(data, item)))) };
  },

  renderLegend(container, _settings, data) {
    container.innerHTML = data ? heatmapLegend(heatmapFor(data.verses)) : '';
  },

  summary: (_settings, data) => ({ strip: heatmapStrip(heatmapFor(data.verses)) }),

  renderSidebarInfo(verse, _isPinned, _settings, data, actions) {
    const quotes = quotesOf(data, verse);
    const line = document.createElement('div');
    if (quotes.length === 0) {
      line.textContent = 'Not quoted in these services';
      return line;
    }
    const total = timesIn(quotes);
    append(line, `Quoted ${total === 1 ? 'once' : `${total} times`}: `);
    quotes.forEach(([number, times, id], i) => {
      const day = data.verses.days[number];
      if (i > 0) append(line, ', ');
      const map = quoteLink(day, id, __LIVE__);
      const animations = animationLinks(day, [verse.id], data, __LIVE__);
      line.append(
        animations.length > 0 && actions
          ? dayMenu(dayName(day), map, animations, actions.holdPopup)
          : anchor(map, dayName(day)),
      );
      if (quotes.length > 1) append(line, `\u00a0${times}`);
    });
    return line;
  },
};
