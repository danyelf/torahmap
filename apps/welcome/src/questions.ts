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
  name: string;
  questions: readonly [Question, ...Question[]];
}

const view = (params: Record<string, string>) => `?${new URLSearchParams(params)}`;

/** Asked beside the picture of Genesis, which shows its view. */
export const FATHERS: Question = {
  id: 'abraham-isaac-jacob',
  ask: 'Where else are they named?',
  page: TANAKH,
  query: view({ search: 'אברהם,יצחק,יעקב' }),
};

export const SECTIONS: readonly Section[] = [
  {
    name: 'Tanakh',
    questions: [
      {
        id: 'names-of-god',
        ask: 'Which name of God, and where?',
        page: TANAKH,
        query: view({ search: 'יהוה,אלהים' }),
      },
      {
        id: 'israel-or-judah',
        ask: 'Which kingdom, Israel or Judah?',
        page: TANAKH,
        query: view({ search: 'ישראל,יהודה' }),
      },
      {
        id: 'longest-verses',
        ask: 'Which verses run longest?',
        page: TANAKH,
        query: view({ overlay: 'verse-length' }),
      },
      {
        id: 'phrases',
        ask: 'Which phrases come back?',
        page: TANAKH,
        query: view({ overlay: 'echoes' }),
      },
    ],
  },
  {
    name: 'Talmud',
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
    name: 'Prayer',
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
