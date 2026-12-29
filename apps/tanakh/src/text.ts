// The Tanakh as a text for the app shell.

import { createCamera } from './camera.ts';
import { tanakhMap } from './map.ts';
import { popupText } from './popup.ts';
import { EXAMPLES, verseReader } from './references.ts';
import { STORIES } from '@torahmap/stories/tanakh';
import { resolveStops } from './stories.ts';
import { registerAllOverlays, getAllOverlays } from './overlays/index.ts';
import { configure as configureSearch, searchTool, type SearchSettings } from './search/index.ts';
import { listenForWordClicks } from './search/wordClicks.ts';
import type { TanakhLayout } from './types.ts';
import { tanakhFiles } from './files.ts';
import type { MapText } from '@torahmap/kit/contracts/text.ts';
import { tanakhSite } from './site.ts';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { ENGLISH, HEBREW } from '@torahmap/kit/controls/language.ts';

export const tanakhText: MapText<TanakhLayout, SearchSettings> = {
  site: tanakhSite,
  link: LINK_KEYS,
  languages: [HEBREW, ENGLISH],
  files: tanakhFiles,
  opensStory: false,

  open(loaded) {
    registerAllOverlays();
    const { data, sections, bounds, map } = tanakhMap(loaded);

    return {
      ...map,

      popupText,

      overlays: getAllOverlays(),

      search: searchTool,

      stories: {
        list: STORIES,
        resolve: (stops, _start, items, squares, focus, viewport) =>
          resolveStops(
            stops,
            createCamera(viewport, bounds, LINK_KEYS.zoom),
            items,
            squares,
            focus,
            viewport,
            LINK_KEYS.zoom,
          ),
      },

      goTo: { examples: EXAMPLES, ...verseReader(data.books) },

      area: (v) => ({ area: v.book, section: sections.get(v.book) ?? '' }),

      start(shell) {
        // Most hits are off screen, so a result travels to its verse as well as pinning it.
        configureSearch({ verses: map.items, callbacks: { onVerseClick: shell.pinAndGlide } });
        listenForWordClicks(shell);
        // An edited story reloads in place on the dev server, keeping the reader's scroll.
        if (import.meta.hot) {
          import.meta.hot.accept('@torahmap/stories/tanakh', (module) => {
            if (module) shell.storiesChanged(module.STORIES);
          });
        }
      },
    };
  },
};
