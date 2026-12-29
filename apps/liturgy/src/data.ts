// The data files in public/data/liturgy/, which scripts/liturgy/build.py writes, and their shapes.

import { LITURGY } from '@torahmap/site';
import type { Loaded } from '@torahmap/kit/data/files.ts';
import type { DaySlug } from './days.ts';

/** The liturgy's folder in public/data/. */
export const LITURGY_DATA_DIR = LITURGY.dataDir;

export const structureFile = (day: DaySlug): string => `${LITURGY_DATA_DIR}/${day}/structure.json`;
export const textsFile = (day: DaySlug): string => `${LITURGY_DATA_DIR}/${day}/texts.json`;
/** Where each sentence is said, on all five days. */
export const SAID_FILE = `${LITURGY_DATA_DIR}/said.json`;
/** How many times each day quotes each verse of the Tanakh, and where first. */
export const VERSES_FILE = `${LITURGY_DATA_DIR}/verses.json`;
/** Every different sentence, and how many squares say it on each day. */
export const SENTENCES_FILE = `${LITURGY_DATA_DIR}/sentences.json`;

/** Where in the Tanakh a quoted verse stands. */
export type SourcePart = 'torah' | 'prophets' | 'psalms' | 'writings';

export interface Square {
  /** `<service slug>.<n>`, n from 0 within the service. */
  id: string;
  /** Which of the texts' `pieces` holds it. */
  piece: number;
  /** How many times the day says it, 1 to 5; none for a sentence too short to count. */
  repeats?: number;
  /** Its sentence's number in SAID_FILE's `said`; none for a sentence too short to count. */
  said?: number;
  /** Starts a new row. */
  row?: true;
  /** A piyut's refrain, set apart at the end of its stanzas' row. */
  refrain?: true;
  /** The last of a piyut's opening words, set apart from the stanza after it on its row. */
  opener?: true;
  /**
   * The Tanakh verses it quotes, the one quoting most first, and the words that quote each: start,
   * end pairs of word numbers.
   */
  sources?: { part: SourcePart; ref: string; words: number[] }[];
  /** When it is said, as "on Shabbat"; none for one said on every day its map stands for. */
  when?: string;
  /** A Torah reading, whose text the map does not hold. */
  reading?: true;
}

export interface Prayer {
  name: string;
  /** Its name in Hebrew. */
  he: string;
  squares: Square[];
}

export interface Section {
  name: string;
  /** Its name in Hebrew. */
  he: string;
  prayers: Prayer[];
}

export interface Service {
  name: string;
  /** Its name in Hebrew. */
  he: string;
  slug: string;
  sections: Section[];
}

export interface Structure {
  day: DaySlug;
  services: Service[];
}

export interface Texts {
  /** Each square's Hebrew by id; a reading has none. */
  he: Readonly<Record<string, string>>;
  /** The siddur's pieces: where each stands in the siddur. */
  pieces: { ref: string }[];
}

export interface Said {
  /** Every day's sections, named only where the service has others. */
  sections: { day: DaySlug; service: string; section?: string }[];
  /** For each different sentence, each section that says it, by number, and its first square there. */
  said: [section: number, id: string][][];
}

export interface QuotedVerses {
  days: DaySlug[];
  /** For each verse, as "Exodus 3:6", each day that quotes it, by number, and its first square there. */
  quoted: Readonly<Record<string, readonly [day: number, times: number, id: string][]>>;
}

export interface Sentences {
  days: DaySlug[];
  /** Each different sentence, with the number of squares that say it on each day. */
  sentences: [he: string, counts: number[]][];
}

export function structureFrom(loaded: Loaded, day: DaySlug): Structure {
  const structure = loaded.get(structureFile(day)) as Structure | undefined;
  if (!structure) throw new Error(`Could not load ${structureFile(day)}`);
  return structure;
}

/** Where a sentence stands, as its popup and search name it. */
export const placeOf = (section: Section, prayer: Prayer): string =>
  `${section.name} › ${prayer.name}`;
