// How many times the liturgy map's five days quote each verse.

import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { verseRef } from '@torahmap/link/tanakh';
import { VERSES_FILE, type QuotedVerses } from '@torahmap/liturgy/data.ts';
import { dayName } from '@torahmap/liturgy/days.ts';
import { liturgySite } from '@torahmap/liturgy/site.ts';
import { LITURGY_OVERLAY } from '@torahmap/overlay-catalog';
import { memoByValue } from '@torahmap/utils';
import type { TanakhIdentity } from '../types.ts';
import { heatmapLegend, heatmapStrip, heatmapTo } from './heatmap.ts';

export interface LiturgyData {
  verses: QuotedVerses;
}

const sum = (counts: readonly number[]) => counts.reduce((a, b) => a + b, 0);

const heatmapFor = memoByValue(({ quoted }: QuotedVerses) =>
  heatmapTo(Math.max(1, ...Object.values(quoted).map(sum))),
);

const countsOf = ({ verses }: LiturgyData, verse: TanakhIdentity): readonly number[] =>
  verses.quoted[verseRef(verse)] ?? [];

export const liturgyOverlay: Overlay<TanakhIdentity, void, LiturgyData> = {
  ...LITURGY_OVERLAY,
  credits: liturgySite.credits,
  data: { verses: VERSES_FILE },

  pictureFor({ items, data }) {
    const { colorOf } = heatmapFor(data.verses);
    return { colors: items.map((item) => colorOf(sum(countsOf(data, item)))) };
  },

  renderLegend(container, _settings, data) {
    container.innerHTML = data ? heatmapLegend(heatmapFor(data.verses)) : '';
  },

  summary: (_settings, data) => ({ strip: heatmapStrip(heatmapFor(data.verses)) }),

  getHoverInfo(verse, _settings, data) {
    const counts = countsOf(data, verse);
    const total = sum(counts);
    if (total === 0) return 'Not quoted in these services';
    const on = data.verses.days.flatMap((day, i) =>
      counts[i] ? [{ name: dayName(day), times: counts[i] }] : [],
    );
    const days = on.map(({ name, times }) => (on.length > 1 ? `${name} ${times}` : name));
    return `Quoted ${total === 1 ? 'once' : `${total} times`}: ${days.join(', ')}`;
  },
};
