// What each print shows: every verse's position and colors, the titles, and
// the key, as plain data for draw().

import { BAND_OFFSET, MULTICOLOR_GROWTH, SQUARE_GAP } from '@torahmap/engine';
import { readFileSync } from 'node:fs';
import { loadNamedFiles } from '@torahmap/kit/data/files.ts';
import { STRUCTURE_FILE, TEXTS_FILE, type VerseTexts } from '@torahmap/tanakh/verseTexts.ts';
import {
  deriveHaftarah,
  HAFTARAH_FILES,
  type HaftarahData,
  type HaftarahDerivation,
  type HaftarahItem,
} from '@torahmap/tanakh/overlays/haftarah/readings.ts';
import { buildDictionary, type Dictionary } from '@torahmap/tanakh/search/search.ts';
import { DICTIONARY_FILES, type DictionaryFiles } from '@torahmap/tanakh/search/data.ts';
import { versesFor } from '@torahmap/tanakh/search/dictionary.ts';
import {
  chosenMeanings,
  meaningsMode,
  phraseMeanings,
  selectedKeys,
} from '@torahmap/tanakh/search/meanings.ts';
import { MEANINGS_KEY } from '@torahmap/overlay-catalog';
import { activeTerms, termsFromUrl } from '@torahmap/search';
import type { Book, TanakhLayout, TorahData } from '@torahmap/tanakh/types.ts';
import {
  INK,
  INK_SOFT,
  termInk,
  TERM_HUES,
  PAPER,
  PALE_TAUPE,
  readingColors,
  WALNUT,
  type Unmatched,
} from './color.ts';
import { HEBREW, LATIN } from './fonts.ts';
import { printLayout } from './layout.ts';
import type {
  BookTitle,
  Key,
  KeyColumn,
  KeyRow,
  ProofInput,
  SectionTitle,
  SheetInput,
} from './types.ts';

const PALETTE = { paper: PAPER, ink: INK, inkSoft: INK_SOFT };
const FONTS = { hebrew: HEBREW, latin: LATIN };

const SECTION_NAMES = {
  torah: { he: 'תורה', en: 'Five Books' },
  neviim: { he: 'נביאים', en: 'Prophets' },
  ketuvim: { he: 'כתובים', en: 'Writings' },
} as const;

export function loadStructure(): TorahData {
  return JSON.parse(readFileSync(`public/data/${STRUCTURE_FILE}`, 'utf8'));
}

export function titles(verses: TanakhLayout[], books: Book[]) {
  const bookBox = new Map<string, BookTitle>();
  const sectionBox = new Map<Book['section'], SectionTitle>();
  const sectionOf = new Map(books.map((b) => [b.name, b.section]));
  const hebrew = new Map(books.map((b) => [b.name, b.hebrewName]));
  for (const v of verses) {
    const b = bookBox.get(v.book) ?? {
      he: hebrew.get(v.book)!,
      en: v.book,
      minX: Infinity,
      maxX: -Infinity,
      minY: Infinity,
      maxY: -Infinity,
    };
    b.minX = Math.min(b.minX, v.x);
    b.maxX = Math.max(b.maxX, v.x + v.size);
    b.minY = Math.min(b.minY, v.y);
    b.maxY = Math.max(b.maxY, v.y + v.size);
    bookBox.set(v.book, b);

    const section = sectionOf.get(v.book)!;
    const s = sectionBox.get(section) ?? {
      ...SECTION_NAMES[section],
      minX: Infinity,
      maxX: -Infinity,
      minY: Infinity,
      maxY: -Infinity,
    };
    s.minX = Math.min(s.minX, v.x);
    s.maxX = Math.max(s.maxX, v.x + v.size);
    s.minY = Math.min(s.minY, v.y);
    s.maxY = Math.max(s.maxY, v.y + v.size);
    sectionBox.set(section, s);
  }
  const torah = verses.filter((v) => sectionOf.get(v.book) === 'torah');
  return {
    books: [...bookBox.values()],
    sections: [...sectionBox.values()],
    torahMinX: Math.min(...torah.map((v) => v.x)),
    torahTopY: Math.min(...torah.map((v) => v.y)),
  };
}

function sheet(
  layout: TanakhLayout[],
  structure: TorahData,
  /** A verse's colors; none for a verse in no reading or search. */
  fillsOf: (v: TanakhLayout) => string[],
  unmatched: Unmatched,
  key: Key,
  credits: string,
  marks: boolean,
): SheetInput {
  return {
    kind: 'sheet',
    palette: PALETTE,
    fonts: FONTS,
    verses: layout.map((v, i) => {
      const fills = fillsOf(v);
      return {
        x: v.x + (v.jitter?.x ?? 0),
        y: v.y + (v.jitter?.y ?? 0),
        side: v.size - SQUARE_GAP,
        ...(fills.length ? { fills } : { fills: [unmatched.fill], opacity: unmatched.opacity(i) }),
      };
    }),
    ...titles(layout, structure.books),
    logoSvg: readFileSync('apps/tanakh/src/mapTitle.svg', 'utf8'),
    key,
    credits,
    bandOffset: BAND_OFFSET,
    growth: MULTICOLOR_GROWTH,
    marks,
  };
}

const CATEGORY_NAMES: Record<string, string> = {
  'high-holidays': 'High Holy Days',
  sukkot: 'Sukkot',
  other: 'Other occasions',
  'four-shabbatot': 'The four Sabbaths',
  pesach: 'Pesach',
  shavuot: 'Shavuot',
  'fast-days': 'Fast days',
  'rosh-chodesh': 'New moon',
};

/** Two kinds of occasion to a column. */
export const OCCASION_COLUMNS = [
  ['high-holidays', 'sukkot'],
  ['other', 'four-shabbatot'],
  ['pesach', 'shavuot'],
  ['fast-days', 'rosh-chodesh'],
];

export function haftarahKey(derived: HaftarahDerivation, colors: string[], torah: Book[]): Key {
  const row = (item: HaftarahItem): KeyRow => ({
    swatch: colors[derived.items.indexOf(item)],
    he: item.hebrewName,
    en: item.name,
  });
  const portions: KeyColumn[] = torah.map((book) => ({
    heading: { he: book.hebrewName, en: book.name },
    width: 170,
    groups: [
      {
        rows: derived.items.filter((i) => 'torah' in i && i.torah.book === book.name).map(row),
      },
    ],
  }));
  const occasions = derived.items.filter((i) => !('torah' in i));
  for (const item of occasions) {
    const category = 'category' in item ? item.category : '';
    if (!OCCASION_COLUMNS.flat().includes(category)) {
      throw new Error(`The key has no column for "${category}" (${item.name}).`);
    }
  }
  const occasionColumns: KeyColumn[] = OCCASION_COLUMNS.map((kinds) => ({
    width: 270,
    groups: kinds.map((kind) => ({
      heading: CATEGORY_NAMES[kind],
      rows: occasions.filter((i) => 'category' in i && i.category === kind).map(row),
    })),
  }));
  return {
    he: 'הפטרות',
    en: 'Haftarot · the prophetic readings',
    notes: [
      'Each week’s Torah portion and the passage from the Prophets read after it share a color; the holidays and special Sabbaths continue around the wheel.',
      'A verse read on more than one occasion is split corner to corner, one band for each reading. Verses in no reading are brown. Ashkenazi custom.',
    ],
    columns: [...portions, ...occasionColumns],
  };
}

/** The haftarah overlay's data: its mappings file, loaded as the site loads it, and the structure. */
export async function loadHaftarahData(structure: TorahData): Promise<HaftarahData> {
  const { mappings } = await loadNamedFiles<{ mappings: HaftarahData['mappings'] }>({
    mappings: HAFTARAH_FILES.mappings,
  });
  return { mappings, structure };
}

export async function haftarahSheet(structure: TorahData, marks: boolean): Promise<SheetInput> {
  const derived = deriveHaftarah(await loadHaftarahData(structure), 'ashkenazi');
  const colors = readingColors(derived.items.length);
  const colorOf = (item: HaftarahItem) => colors[derived.items.indexOf(item)];
  // As colorAt in apps/tanakh/src/overlays/haftarah.ts: a Torah verse shows its portion,
  // any other verse every reading it is part of.
  const fillsOf = (v: TanakhLayout) => {
    const key = v.id;
    const parsha = derived.torahVerseToParsha.get(key);
    const items = parsha ? [parsha] : (derived.haftarahVerseToItem.get(key) ?? []);
    return items.map(colorOf);
  };
  return sheet(
    printLayout(structure),
    structure,
    fillsOf,
    WALNUT,
    haftarahKey(
      derived,
      colors,
      structure.books.filter((b) => b.section === 'torah'),
    ),
    'torahmap.org · Text of the Tanakh from Sefaria · Haftarah tables from hebcal',
    marks,
  );
}

/** Abraham, Isaac, Jacob, Moses and David, each narrowed to the person, so יצחק never marks "laugh". */
export const FIVE_NAMES_LINK =
  'https://torahmap.org/?' +
  new URLSearchParams({
    search: 'אברהם, יצחק, יעקב, משה, דוד',
    [MEANINGS_KEY]: '>BRHM/@heb,JYXQ/@heb,J<QB/@heb,MCH=/@heb|MCH/@arc,DWD==/@heb',
  });

/** Search's dictionary, from its three files loaded as the site loads them. */
export async function loadDictionary(): Promise<Dictionary> {
  return buildDictionary(await loadNamedFiles<DictionaryFiles>(DICTIONARY_FILES));
}

export interface LinkTerm {
  he: string;
  /** The glosses of the meanings the link keeps. */
  en: string;
  verses: Set<string>;
}

/**
 * Each term a site link searches, read as the site reads the link. The print
 * draws single Hebrew words searched by meaning, the site's default for Hebrew.
 */
export function linkTerms(dictionary: Dictionary, link: string): LinkTerm[] {
  const terms = activeTerms({
    terms: termsFromUrl(Object.fromEntries(new URL(link).searchParams), meaningsMode),
  });
  if (terms.length === 0) throw new Error(`The link searches for nothing: ${link}`);
  if (terms.length > TERM_HUES.length) {
    throw new Error(
      `The print has inks for ${TERM_HUES.length} terms; the link has ${terms.length}.`,
    );
  }
  return terms.map((term) => {
    if ((term.mode ?? meaningsMode.id) !== meaningsMode.id || phraseMeanings(dictionary, term)) {
      throw new Error(`"${term.text}": the print draws single words searched by meaning.`);
    }
    const meanings = chosenMeanings(dictionary, term);
    if (meanings.length === 0) throw new Error(`"${term.text}" is not in the dictionary.`);
    return {
      he: term.text,
      en: [...new Set(meanings.map((m) => m.gloss))].join(', '),
      verses: versesFor(dictionary, selectedKeys(dictionary, term)),
    };
  });
}

export async function searchSheet(
  structure: TorahData,
  link: string,
  marks: boolean,
): Promise<SheetInput> {
  const terms = linkTerms(await loadDictionary(), link);
  const inks = terms.map((_, i) => termInk(i));
  const fillsOf = (v: TanakhLayout) => inks.filter((_, k) => terms[k].verses.has(v.id));
  // The terms alone: no title, no notes.
  const key: Key = {
    he: '',
    en: '',
    notes: [],
    columns: [
      {
        width: 400,
        groups: [{ rows: terms.map((t, k) => ({ swatch: inks[k], he: t.he, en: t.en })) }],
      },
    ],
    // A few terms are the print's caption, not a table to look things up in.
    scale: 2,
  };
  return {
    ...sheet(
      printLayout(structure),
      structure,
      fillsOf,
      PALE_TAUPE,
      key,
      'torahmap.org · Text of the Tanakh from Sefaria · Dictionary from the ETCBC BHSA',
      marks,
    ),
    keyUnder: structure.books.filter((b) => b.section === 'ketuvim').at(-1)!.name,
  };
}

/**
 * A verse's first word, without vowels or accents, run on into the next when
 * it has only two letters. A single letter is never a word, so it is skipped.
 */
export function openingLetters(hebrew: string): string {
  const words = hebrew
    .replace(/־/g, ' ') // maqaf
    .replace(/[^א-ת\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  return words[0]?.length === 2 ? words.slice(0, 2).join('') : (words[0] ?? '');
}

/** The haftarah print's opening of Genesis, with each verse's opening letters. */
function microtextPatch(haftarah: SheetInput, structure: TorahData): ProofInput['microtext'] {
  const texts: VerseTexts = JSON.parse(readFileSync(`public/data/${TEXTS_FILE}`, 'utf8'));
  const layout = printLayout(structure);
  const start =
    haftarah.verses[
      layout.findIndex((v) => v.book === 'Genesis' && v.chapter === 1 && v.verse === 1)
    ];
  return {
    title: 'Genesis 1–5',
    verses: haftarah.verses,
    words: layout.map((v) => openingLetters(texts[v.book]?.[v.chapter]?.[v.verse]?.he ?? '')),
    // Genesis runs right to left, so its first verse is at the patch's top right.
    center: { x: start.x + start.side - 120, y: start.y + 45 },
  };
}

/** Patches of the map at print scale, and every color the prints use. */
export function proofInput(
  haftarah: SheetInput,
  search: SheetInput,
  scale: number,
  structure: TorahData,
): ProofInput {
  const readings = haftarah.key.columns.flatMap((c) => c.groups.flatMap((g) => g.rows));
  const names = search.key.columns.flatMap((c) => c.groups.flatMap((g) => g.rows));
  return {
    kind: 'proof',
    palette: PALETTE,
    fonts: FONTS,
    scale,
    patches: [
      { title: 'Haftarah · Isaiah 40–60', verses: haftarah.verses, center: { x: 1400, y: 880 } },
      { title: 'Five names · Genesis 22–32', verses: search.verses, center: { x: 3200, y: 220 } },
    ],
    microtext: microtextPatch(haftarah, structure),
    swatches: [
      ['paper', PAPER],
      ['ink', INK],
      ['quiet ink', INK_SOFT],
      ['unread', WALNUT.fill],
      ['unnamed', PALE_TAUPE.fill],
      ...names.map((r) => [r.en, r.swatch]),
      ...readings.map((r) => [r.en, r.swatch]),
    ].map(([name, value]) => ({ fill: value, name, value })),
    bandOffset: haftarah.bandOffset,
    growth: haftarah.growth,
  };
}
