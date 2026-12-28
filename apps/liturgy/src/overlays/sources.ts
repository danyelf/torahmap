import { append } from '@torahmap/kit/text/append.ts';
import type { Overlay } from '@torahmap/kit/contracts/overlay.ts';
import { HEBREW } from '@torahmap/kit/controls/language.ts';
import { anchor } from '@torahmap/kit/text/links.ts';
import { verseIdOfRef } from '@torahmap/link/tanakh';
import { colorMark } from '@torahmap/search';
import { animationLinks } from '../animated/animationLinks.ts';
import { animationFiles, animationsOf, type AnimationFiles } from '../animated/animations.ts';
import type { SourcePart } from '../data.ts';
import { SOURCES_OVERLAY_ID } from '../dayLink.ts';
import type { DaySlug } from '../days.ts';
import { siddurIcon } from '../icons.ts';
import type { SentenceItem } from '../layout.ts';
import { swatches, swatchOverlay } from './swatchOverlay.ts';

const PARTS: readonly SourcePart[] = ['torah', 'prophets', 'psalms', 'writings'];
const SWATCHES = swatches(
  ['#c2412d', '#2f6db5', '#e6a817', '#7a4fa3'],
  ['Torah', 'Prophets', 'Psalms', 'Other Writings'],
);

const colors = swatchOverlay<AnimationFiles>(
  {
    id: SOURCES_OVERLAY_ID,
    name: 'Sources',
    description: 'The sentences that quote the Tanakh, by where the verse stands.',
  },
  SWATCHES,
  (item) => {
    const at = PARTS.findIndex((part) => part === item.square.sources?.[0].part);
    return at < 0 ? null : at;
  },
);

/** The overlay on `day`'s map, linking a sentence to the day's animations. */
export const sourcesOverlay = (day: DaySlug): Overlay<SentenceItem, unknown, AnimationFiles> => ({
  ...colors,
  data: animationFiles(animationsOf(day)),

  renderSidebarInfo({ square, service }, _isPinned, _settings, data) {
    const verses = (square.sources ?? []).map(({ ref }) => verseIdOfRef(ref));
    const links = animationLinks(day, verses, data, __LIVE__, service.slug);
    if (links.length === 0) return null;
    const box = document.createElement('div');
    for (const { name, href } of links) {
      const line = document.createElement('div');
      append(line, siddurIcon(true), ' ', anchor(href, name));
      box.append(line);
    }
    return box;
  },

  // The words that quote each verse, marked as search marks a term, in the color of the verse's part.
  highlightItemText(item, text, language) {
    const fragment = document.createDocumentFragment();
    const sources = language === HEBREW ? (item.square.sources ?? []) : [];
    const stretches = sources
      .flatMap(({ part, words }) =>
        words.flatMap((start, i) => (i % 2 ? [] : [{ start, end: words[i + 1], part }])),
      )
      .sort((a, b) => a.start - b.start);
    const words = [...text.matchAll(/\S+/g)];
    let at = 0;
    for (const { start, end, part } of stretches) {
      const first = words[start];
      const last = words[end - 1];
      if (!first || !last) break;
      if (first.index < at) continue; // two verses' words meeting inside one word
      const color = SWATCHES[PARTS.indexOf(part)].color;
      const stop = last.index + last[0].length;
      append(
        fragment,
        text.slice(at, first.index),
        colorMark(text.slice(first.index, stop), color),
      );
      at = stop;
    }
    append(fragment, text.slice(at));
    return fragment;
  },
});
