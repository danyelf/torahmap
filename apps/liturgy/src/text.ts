// One day's prayer services as a text for the app shell.

import { cameraToFit } from '@torahmap/engine';
import { TERM_SEARCH_PARAMS, type LinkKeys } from '@torahmap/link';
import type { TermSettings } from '@torahmap/search';
import { TORAHMAP_ICON } from '@torahmap/kit/contracts/page.ts';
import type { MapText } from '@torahmap/kit/contracts/text.ts';
import { HEBREW } from '@torahmap/kit/controls/language.ts';
import { anchor } from '@torahmap/kit/text/links.ts';
import { verseIdOfRef } from '@torahmap/link/tanakh';
import { referencesLink } from '@torahmap/overlay-catalog';
import { SITE_NAME, tanakhUrl } from '@torahmap/site';
import type { Story } from '@torahmap/stories';
import { sefariaUrl } from '@torahmap/utils';
import { baseColor, isReading, READING_RING } from './baseColor.ts';
import { placeOf, structureFrom, textsFile, type Texts } from './data.ts';
import { DAY_KEY, dayName, type DaySlug } from './days.ts';
import { liturgyFiles } from './files.ts';
import { computeLayout, dayBox, type SentenceItem } from './layout.ts';
import { createMapNames } from './mapNames.ts';
import { createMapTitle } from './mapTitle.ts';
import { liturgyOverlays, SOURCES_OVERLAY_ID } from './overlays/index.ts';
import { liturgySearch } from './search.ts';
import { liturgySite } from './site.ts';

/** A piece's page on Sefaria, from its reference: the title, then its number. */
function pieceUrl(ref: string): string {
  const at = ref.lastIndexOf(' ');
  return sefariaUrl(ref.slice(0, at), [ref.slice(at + 1)]);
}

// The References overlay's category for the liturgy, as public/data/overlays/commentary/ names it.
export const LITURGY_CATEGORY = 'Liturgy';

/** How close the Tanakh's map opens on a quoted verse. */
const VERSE_ZOOM = 3.5;

/** A link to a verse on the Tanakh's map, led by that map's icon. */
function verseLink(ref: string): HTMLAnchorElement {
  const path = referencesLink(verseIdOfRef(ref), LITURGY_CATEGORY, VERSE_ZOOM);
  const link = anchor(tanakhUrl(path, __LIVE__), ref);
  const icon = document.createElement('img');
  icon.src = TORAHMAP_ICON;
  icon.alt = SITE_NAME;
  link.prepend(icon);
  return link;
}

/** Links to the verses a square quotes, for its popup, or nothing when it quotes none. */
function sourceLine({ square }: SentenceItem): Node | undefined {
  if (!square.sources) return undefined;
  const line = document.createElement('div');
  square.sources.forEach(({ ref }, i) => {
    if (i > 0) line.append('; ');
    line.append(verseLink(ref));
  });
  return line;
}

// The shell opens on a story; the day's story is one stop showing all of it.
const wholeDay = (name: string): Story => ({
  id: 'liturgy',
  data: {
    title: name,
    description: '',
    draft: false,
    stops: [
      {
        id: 'start',
        text: `${name}’s prayer services.`,
        camera: 'initial',
        overlay: null,
      },
    ],
  },
});

export function liturgyText(day: DaySlug): MapText<SentenceItem, TermSettings> {
  const name = dayName(day);
  const link: LinkKeys = {
    square: 'at',
    search: TERM_SEARCH_PARAMS,
    overlayParams: () => undefined,
    zoom: { min: 0.08, max: 12, start: 1 },
    fixed: { [DAY_KEY]: day },
  };
  const search = liturgySearch(day);

  return {
    site: liturgySite,
    link,
    languages: [HEBREW],
    files: liturgyFiles(day),

    open(loaded) {
      const laid = computeLayout(structureFrom(loaded, day));

      return {
        items: laid.items,

        startCamera: (viewport) =>
          cameraToFit(dayBox(laid), viewport.width, viewport.height, link.zoom),

        baseColor,
        baseRing: (item) => (isReading(item) ? READING_RING : null),

        labels(container) {
          const moveTitle = createMapTitle(day, link.square, laid.bounds.width, container);
          const moveNames = createMapNames(laid.names, container);
          return (pan, zoom) => {
            moveNames(pan, zoom);
            moveTitle(pan, zoom);
          };
        },

        popupText(item, loadedFiles, overlay) {
          const texts = loadedFiles.get(textsFile(day)) as Texts | undefined;
          const piece = texts?.pieces[item.square.piece];
          const reading = isReading(item);
          return {
            ref: reading ? 'Torah reading' : placeOf(item.section, item.prayer),
            hebrew: reading ? '' : (texts?.he[item.id] ?? ''),
            english: '',
            link: piece ? pieceUrl(piece.ref) : '',
            refDetail: overlay?.tool.id === SOURCES_OVERLAY_ID ? sourceLine(item) : undefined,
          };
        },

        overlays: liturgyOverlays(day, link.square),

        search: search.tool,

        start(shell) {
          search.configure(laid.items, shell.pinAndGlide);
        },

        stories: {
          list: [wholeDay(name)],
          resolve: (stops, camera) => stops.map((stop) => ({ ...stop, camera: { ...camera } })),
        },

        goTo: { examples: [], read: () => null, complete: () => [], languageOf: () => HEBREW },

        area: (item) => ({ area: item.service.name, section: item.section.name }),
      };
    },
  };
}
