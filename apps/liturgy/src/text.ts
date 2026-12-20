// One day's prayer services as a text for the app shell.

import { cameraToFit } from '@torahmap/engine';
import { TERM_SEARCH_PARAMS, type LinkKeys } from '@torahmap/link';
import type { TermSettings } from '@torahmap/search';
import type { MapText } from '@torahmap/kit/contracts/text.ts';
import { ENGLISH, HEBREW } from '@torahmap/kit/controls/language.ts';
import { createMapLabels } from '@torahmap/kit/labels/mapLabels.ts';
import type { Story } from '@torahmap/stories';
import { sefariaUrl } from '@torahmap/utils';
import { baseColor, isReading, READING_RING } from './baseColor.ts';
import { placeOf, structureFrom, textsFile, type Texts } from './data.ts';
import { SQUARE_KEY } from './dayPicker.ts';
import { DAY_KEY, dayName, type DaySlug } from './days.ts';
import { liturgyFiles } from './files.ts';
import { computeLayout, dayBox, SERVICE_LABEL_SIZE, TAB, type SentenceItem } from './layout.ts';
import { createMapTitle } from './mapTitle.ts';
import { LITURGY_OVERLAYS, SOURCES_OVERLAY_ID } from './overlays/index.ts';
import { liturgySearch } from './search.ts';
import { liturgySite } from './site.ts';

/** A piece's page on Sefaria, from its reference: the title, then its number. */
function pieceUrl(ref: string): string {
  const at = ref.lastIndexOf(' ');
  return sefariaUrl(ref.slice(0, at), [ref.slice(at + 1)]);
}

/** The verse a square quotes, for its popup, or nothing when it quotes none. */
function sourceLine({ square }: SentenceItem): Node | undefined {
  if (!square.source) return undefined;
  const line = document.createElement('div');
  line.textContent = square.source.ref;
  return line;
}

// The shell opens on a story, so the day has one stop showing all of it until a real story is written.
const wholeDay = (name: string): Story => ({
  id: 'liturgy',
  data: {
    title: name,
    description: '',
    draft: false,
    stops: [
      {
        id: 'start',
        text: `${name}’s prayer services, a square for each sentence.`,
        camera: 'initial',
        overlay: null,
      },
    ],
  },
});

export function liturgyText(day: DaySlug): MapText<SentenceItem, TermSettings> {
  const name = dayName(day);
  const link: LinkKeys = {
    square: SQUARE_KEY,
    search: TERM_SEARCH_PARAMS,
    overlayParams: () => undefined,
    zoom: { min: 0.08, max: 12, start: 1 },
    fixed: { [DAY_KEY]: day },
  };
  const search = liturgySearch(day);

  return {
    site: liturgySite,
    link,
    languages: [HEBREW, ENGLISH],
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
          const moveTitle = createMapTitle(day, container);
          const moveLabels = createMapLabels(laid.books, container, {
            sectionNames: Object.fromEntries(
              laid.books.map((b) => [b.section, { he: '', en: b.section }]),
            ),
            sectionSize: SERVICE_LABEL_SIZE,
            tab: TAB,
            direction: 'ltr',
            sectionSide: 'top',
          });
          return (pan, zoom) => {
            moveLabels(pan, zoom);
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
            english: reading ? '' : (piece?.en ?? ''),
            link: piece ? pieceUrl(piece.ref) : '',
            refDetail: overlay?.tool.id === SOURCES_OVERLAY_ID ? sourceLine(item) : undefined,
          };
        },

        overlays: LITURGY_OVERLAYS,

        search: search.tool,

        start(shell) {
          search.configure(laid.items, shell.pinAndGlide);
        },

        stories: {
          list: [wholeDay(name)],
          resolve: (stops, camera) => stops.map((stop) => ({ ...stop, camera: { ...camera } })),
        },

        goTo: { examples: [], read: () => null, complete: () => [], languageOf: () => ENGLISH },

        area: (item) => ({ area: item.service.name, section: item.section.name }),
      };
    },
  };
}
