// The questions the welcome page asks, and the view that answers each.

import { LITURGY, SIDDUR, TALMUD, TANAKH, type TextPage } from '@torahmap/site';

export interface Question {
  /** Telemetry's name for it. */
  id: string;
  ask: string;
  page: TextPage;
  /** The view's link, which names no place, so its map opens whole. */
  query: string;
}

export interface Section {
  id: string;
  name: string;
  hebrew: string;
  /** What a square, a row and a block of its map are. */
  squares: string;
  /** What its picture shows, for a reader who cannot see it: the first question's view. */
  alt: string;
  /** The height its map takes in a picture as wide as the page's. */
  pictureHeight: number;
  questions: readonly [Question, ...Question[]];
}

const view = (params: Record<string, string>) => `?${new URLSearchParams(params)}`;

const NAMES_OF_GOD = view({ search: 'יהוה,אלהים' });
const VERSE_LENGTH = view({ overlay: 'verse-length' });
const ECHOES = view({ overlay: 'echoes' });

export const SECTIONS: readonly Section[] = [
  {
    id: 'tanakh',
    name: 'Tanakh',
    hebrew: 'תנ״ך',
    squares: 'A square is a verse, a row is a chapter, a block is a book.',
    alt: 'The whole Tanakh, the verses with each of two names of God in its own color.',
    pictureHeight: 330,
    questions: [
      {
        id: 'names-of-god',
        ask: 'Which name of God, and where?',
        page: TANAKH,
        query: NAMES_OF_GOD,
      },
      {
        id: 'jacob-or-israel',
        ask: 'Is he Jacob, or Israel?',
        page: TANAKH,
        query: view({ search: 'יעקב,ישראל' }),
      },
      {
        id: 'longest-verses',
        ask: 'Which verses run longest?',
        page: TANAKH,
        query: VERSE_LENGTH,
      },
      { id: 'phrases', ask: 'Which phrases come back?', page: TANAKH, query: ECHOES },
    ],
  },
  {
    id: 'talmud',
    name: 'Talmud',
    hebrew: 'תלמוד',
    squares:
      'A square is a line or two of text, a row is one side of a daf, a block is a tractate.',
    alt: 'The whole Babylonian Talmud, the passages naming Rabbi Yochanan and Reish Lakish in color.',
    pictureHeight: 260,
    questions: [
      {
        id: 'yochanan-and-reish-lakish',
        ask: 'Where do Rabbi Yochanan and Reish Lakish appear?',
        page: TALMUD,
        query: view({
          overlay: 'rabbis',
          rabbis: 'rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish',
        }),
      },
      {
        id: 'kal-vahomer',
        ask: 'Where does the Talmud argue kal va’homer?',
        page: TALMUD,
        query: view({ search: 'קל וחומר' }),
      },
      {
        id: 'generations',
        ask: 'Which generation is speaking?',
        page: TALMUD,
        query: view({ overlay: 'dating' }),
      },
    ],
  },
  {
    id: 'prayer',
    name: 'Prayer',
    hebrew: 'סידור',
    squares:
      'A square is a sentence, a block is a prayer. Shabbat morning also plays across the map of the Tanakh.',
    alt: 'The Shabbat morning service over the map of the Tanakh, a line running between the verses it quotes.',
    pictureHeight: 380,
    questions: [
      {
        id: 'shabbat-morning',
        ask: 'Where does Shabbat morning take its words from?',
        page: SIDDUR,
        query: '',
      },
      {
        id: 'avinu-malkeinu',
        ask: 'Where does Yom Kippur say Avinu Malkeinu?',
        page: LITURGY,
        query: view({ day: 'yom-kippur', search: 'אבינו מלכנו' }),
      },
    ],
  },
];

/** Genesis under four colorings: the view each shows, and its caption. */
export const GENESIS_VIEWS = [
  { id: 'plain', caption: 'Genesis', query: '' },
  { id: 'names-of-god', caption: 'Two names of God', query: NAMES_OF_GOD },
  { id: 'verse-length', caption: 'Words in each verse', query: VERSE_LENGTH },
  { id: 'echoes', caption: 'Phrases that recur', query: ECHOES },
] as const;
