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
  ask: 'Where else do they appear?',
  page: TANAKH,
  query: view({ search: 'Abraham,Isaac,Jacob' }),
};

export const FATHERS_HEBREW: Question = {
  id: 'abraham-isaac-jacob-hebrew',
  ask: 'אברהם, יצחק, יעקב',
  page: TANAKH,
  query: view({ search: 'אברהם,יצחק,יעקב' }),
};

export const SECTIONS: readonly Section[] = [
  {
    name: 'Tanakh',
    questions: [
      {
        // In Hebrew: the English says "God" for both.
        id: 'names-of-god',
        ask: 'Where is God called יהוה, and where אלהים?',
        page: TANAKH,
        query: view({ search: 'יהוה,אלהים' }),
      },
      {
        id: 'israel-or-judah',
        ask: 'When is the story about Israel, and when about Judah?',
        page: TANAKH,
        query: view({ search: 'Israel,Judah' }),
      },
      {
        id: 'longest-verses',
        ask: 'Which verses are the longest?',
        page: TANAKH,
        query: view({ overlay: 'verse-length' }),
      },
      {
        id: 'phrases',
        ask: 'Which phrases are repeated?',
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
        ask: 'Where does the Talmud argue a fortiori (kal va’homer)?',
        page: TALMUD,
        query: view({ search: 'a fortiori' }),
      },
      {
        id: 'generations',
        ask: 'Which generation of rabbis is speaking?',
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
        ask: 'Which verses does Shabbat morning quote?',
        page: SIDDUR,
        query: '',
      },
      {
        id: 'avinu-malkeinu',
        ask: 'When is Avinu Malkeinu said on Yom Kippur?',
        page: LITURGY,
        query: view({ day: 'yom-kippur', search: 'אבינו מלכנו' }),
      },
    ],
  },
];
