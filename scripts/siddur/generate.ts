/**
 * Writes a service for the siddur's page: the lines of the Shabbat morning service that quote the
 * Tanakh, in order, each with its part of the service, its section and the places it quotes, in the
 * order said.
 *
 * Reads the links export References downloads (scripts/overlays/commentary/refresh.sh); sections.txt
 * beside this file, which orders the sections, sorts them into the six parts of the service and
 * marks those left out; the Hebrew of Siddur Ashkenaz (download.sh beside this file); and the
 * Hebrew of the Tanakh, to find the words a line takes from its verses. Every link from a kept line
 * to the Tanakh counts, whatever its type; a range counts every verse in it.
 *
 * Run with: node scripts/siddur/generate.ts
 */

import { createReadStream } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { parseVerseId, verseId } from '@torahmap/link/tanakh';
import {
  SERVICE_FILE,
  type Place,
  type ServiceFile,
  type ServiceLine,
} from '@torahmap/siddur/service.ts';
import { STRUCTURE_FILE, TEXTS_FILE, getVerseText } from '@torahmap/tanakh/verseTexts.ts';
import { saidAt, saidOrder, wordsFrom } from './words.ts';

const SIDDUR = 'Siddur Ashkenaz, Shabbat, ';
const ROOT = new URL('../../', import.meta.url);
const LINKS_DIR = new URL('data/overlays/commentary/sefaria-links/', ROOT);
const PUBLIC = new URL('public/data/', ROOT);
const SECTIONS = new URL('sections.txt', import.meta.url);
const SIDDUR_TEXT = new URL('data/siddur/siddur-daat.json', ROOT);
const OUT = new URL(SERVICE_FILE('shabbat-morning'), PUBLIC);
// How many words of a line a place keeps, and how many of them come before its verses' own.
const EXCERPT_WORDS = 20;
const LEAD_IN = 3;

interface Section {
  name: string;
  part: number;
  kept: boolean;
  /** Said as one block: all its verses are its first line's. */
  block: boolean;
}

/** The parts, the sections, and the single lines left out, as "<section> <line>". */
function readSections(text: string): {
  parts: string[];
  sections: Section[];
  leftOut: Set<string>;
} {
  const parts: string[] = [];
  const sections: Section[] = [];
  const leftOut = new Set<string>();
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+#.*$/, '').trim();
    const single = /^- (.+), line (\d+)$/.exec(line);
    if (line.startsWith('## ')) parts.push(line.slice(3));
    else if (single) {
      if (!sections.some((s) => s.name === single[1]))
        throw new Error(`sections.txt leaves out a line of "${single[1]}", which it does not list`);
      leftOut.add(`${single[1]} ${single[2]}`);
    } else if (line && !line.startsWith('#')) {
      const [kept, block] = [!line.startsWith('- '), line.startsWith('= ')];
      sections.push({
        name: kept && !block ? line : line.slice(2),
        part: parts.length - 1,
        kept,
        block,
      });
    }
  }
  return { parts, sections, leftOut };
}

/** The fields of one line of the export; no field in it spans lines. */
function csvFields(line: string): string[] {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') ((field += c), i++);
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') (fields.push(field), (field = ''));
    else field += c;
  }
  fields.push(field);
  return fields;
}

type Chapters = Map<string, number[]>;

/** Every verse a Tanakh reference names: "Psalms 146:1-10", "Exodus 15:1-16:2", "Psalms 150". */
function versesOf(ref: string, chapters: Chapters): string[] {
  const m = /^(.+?) (\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?$/.exec(ref);
  const lengths = m && chapters.get(m[1]);
  if (!m || !lengths) throw new Error(`Cannot read the reference "${ref}"`);
  const book = m[1];
  const fromChapter = Number(m[2]);
  const fromVerse = m[3] ? Number(m[3]) : 1;
  let [toChapter, toVerse] = [fromChapter, m[3] ? fromVerse : lengths[fromChapter - 1]];
  if (m[4] && m[5]) [toChapter, toVerse] = [Number(m[4]), Number(m[5])];
  else if (m[4] && m[3]) toVerse = Number(m[4]);
  else if (m[4]) [toChapter, toVerse] = [Number(m[4]), lengths[Number(m[4]) - 1]];
  const verses: string[] = [];
  for (let c = fromChapter; c <= toChapter; c++) {
    const last = c === toChapter ? toVerse : lengths[c - 1];
    if (last === undefined || last > lengths[c - 1])
      throw new Error(`"${ref}" runs past ${book} ${c}`);
    for (let v = c === fromChapter ? fromVerse : 1; v <= last; v++)
      verses.push(verseId(book, c, v));
  }
  return verses;
}

/** "Psalms.34" for "Psalms.34.2". */
function chapterOf(verse: string): string {
  return verse.slice(0, verse.lastIndexOf('.'));
}

/** The chapters every one of whose verses is in `verses`. */
function wholeChapters(verses: string[], chapters: Chapters): string[] {
  const counts = new Map<string, number>();
  for (const v of verses) counts.set(chapterOf(v), (counts.get(chapterOf(v)) ?? 0) + 1);
  return [...counts]
    .filter(([chapter, n]) => {
      const dot = chapter.lastIndexOf('.');
      const book = chapter.slice(0, dot).replaceAll('.', ' ');
      return chapters.get(book)?.[Number(chapter.slice(dot + 1)) - 1] === n;
    })
    .map(([chapter]) => chapter);
}

/**
 * The words of a line of the siddur, without its markup or the instruction some lines open with
 * ("קודם פתיחת הארון אומרים:", "ג"פ -", "קו"ח"), which is unpointed and ends in a colon, a dash or
 * an abbreviation; none for a line it lacks.
 */
function wordsOf(text: unknown): string[] {
  if (typeof text !== 'string') return [];
  const all = text
    .replace(/<[^>]*>/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const said = all.findIndex((word) => /[\u05B0-\u05BC]/.test(word));
  const instruction = all.slice(0, Math.max(said, 0)).findLastIndex((word) => /[:-]$|"/.test(word));
  return all.slice(instruction + 1);
}

/** A line's verses in runs of consecutive verses of one chapter, so a psalm said whole is one. */
function runsOf(verses: string[]): string[][] {
  const runs: string[][] = [];
  for (const id of verses) {
    const run = runs.at(-1);
    const [last, item] = [run && parseVerseId(run.at(-1)!), parseVerseId(id)];
    const follows = last && item && last.book === item.book && last.chapter === item.chapter;
    if (run && follows && item.verse === last.verse + 1) run.push(id);
    else runs.push([id]);
  }
  return runs;
}

/** A place with the stretch of its line from just before its verses' words, or the line's start. */
function placeIn(words: string[], verses: string[], hebrewOf: (id: string) => string): Place {
  const texts = verses.map(hebrewOf);
  const from = wordsFrom(words, texts);
  const start = Math.max(0, saidAt(words, texts) - LEAD_IN);
  const end = start + EXCERPT_WORDS;
  return {
    verses,
    words: words.slice(start, end),
    marked: from.slice(start, end).flatMap((marked, i) => (marked ? [i] : [])),
    cutBefore: start > 0,
    cutAfter: end < words.length,
  };
}

async function main(): Promise<void> {
  const { parts, sections, leftOut } = readSections(await readFile(SECTIONS, 'utf-8'));
  const sectionAt = new Map(sections.map((s, i) => [s.name, i]));
  const siddur = JSON.parse(await readFile(SIDDUR_TEXT, 'utf-8')).text.Shabbat;
  const sectionText = (section: string): unknown[] =>
    section.split(', ').reduce((node, key) => node?.[key], siddur) ?? [];
  const lineText = (section: string, line: number): unknown => sectionText(section)[line - 1];
  const tanakh = JSON.parse(await readFile(new URL(TEXTS_FILE, PUBLIC), 'utf-8'));
  const hebrewOf = (id: string): string => {
    const { book, chapter, verse } = parseVerseId(id)!;
    return getVerseText(tanakh, book, chapter, verse)?.he ?? '';
  };
  const structure = JSON.parse(await readFile(new URL(STRUCTURE_FILE, PUBLIC), 'utf-8')) as {
    books: { name: string; chapters: number[] }[];
  };
  const chapters: Chapters = new Map(structure.books.map((b) => [b.name, b.chapters]));
  const order = new Map(
    structure.books
      .flatMap((b) =>
        b.chapters.flatMap((n, c) =>
          Array.from({ length: n }, (_, v) => verseId(b.name, c + 1, v + 1)),
        ),
      )
      .map((id, i) => [id, i]),
  );

  // Verses by section index and line number.
  const quoted = new Map<number, Map<number, Set<string>>>();
  // By section index, each chapter linked whole and the first line that links it.
  const wholeAt = new Map<number, Map<string, number>>();
  const unplaced = new Set<string>();
  const files = (await readdir(LINKS_DIR)).filter((f) => /^links\d+\.csv$/.test(f));
  if (files.length === 0) throw new Error(`No links export in ${LINKS_DIR.pathname}`);
  for (const file of files) {
    const lines = createInterface({ input: createReadStream(new URL(file, LINKS_DIR)) });
    for await (const line of lines) {
      if (!line.includes(SIDDUR)) continue;
      const [ref1, ref2, , , , cat1, cat2] = csvFields(line);
      const [siddur, tanakh] = cat1 === 'Liturgy' ? [ref1, ref2] : [ref2, ref1];
      if (!siddur.startsWith(SIDDUR) || (cat1 === 'Liturgy' ? cat2 : cat1) !== 'Tanakh') continue;
      const m = /^(.+) (\d+)(?::\d+)?$/.exec(siddur.slice(SIDDUR.length));
      if (!m) continue;
      const at = sectionAt.get(m[1]);
      if (at === undefined) {
        if (/^(Shacharit|Musaf LeShabbat),/.test(m[1])) unplaced.add(m[1]);
        continue;
      }
      if (!sections[at].kept || leftOut.has(`${m[1]} ${m[2]}`)) continue;
      const bySection = quoted.get(at) ?? new Map<number, Set<string>>();
      quoted.set(at, bySection);
      const verses = bySection.get(Number(m[2])) ?? new Set<string>();
      bySection.set(Number(m[2]), verses);
      const linked = versesOf(tanakh, chapters);
      for (const v of linked) verses.add(v);
      for (const chapter of wholeChapters(linked, chapters)) {
        const said = wholeAt.get(at) ?? new Map<string, number>();
        wholeAt.set(at, said);
        said.set(chapter, Math.min(said.get(chapter) ?? Infinity, Number(m[2])));
      }
    }
  }
  // A section that links one line to a whole chapter says that chapter as one block; Sefaria also
  // links some of its other lines to single verses of it (Psalm 34), which would repeat them.
  for (const [at, said] of wholeAt) {
    const bySection = quoted.get(at)!;
    for (const [line, verses] of bySection) {
      for (const v of verses) {
        const first = said.get(chapterOf(v));
        if (first !== undefined && first !== line) verses.delete(v);
      }
      if (verses.size === 0) bySection.delete(line);
    }
  }
  for (const [at, bySection] of quoted) {
    if (!sections[at].block) continue;
    const [first, ...rest] = [...bySection.keys()].sort((a, b) => a - b);
    for (const line of rest) {
      for (const v of bySection.get(line)!) bySection.get(first)!.add(v);
      bySection.delete(line);
    }
  }
  if (unplaced.size > 0) {
    throw new Error(`Sections not in sections.txt:\n  ${[...unplaced].join('\n  ')}`);
  }

  const lines: ServiceLine[] = [...quoted.keys()]
    .sort((a, b) => a - b)
    .flatMap((at) => {
      const { name, part, block } = sections[at];
      return [...quoted.get(at)!.entries()]
        .sort(([a], [b]) => a - b)
        .map(([line, linked]) => {
          const words = block ? sectionText(name).flatMap(wordsOf) : wordsOf(lineText(name, line));
          const verses = [...linked].sort((a, b) => order.get(a)! - order.get(b)!);
          return {
            part,
            section: name.split(', ').at(-1)!,
            places: saidOrder(words, runsOf(verses), hebrewOf).map((run) =>
              placeIn(words, run, hebrewOf),
            ),
          };
        });
    });

  const service: ServiceFile = { parts, lines };
  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(service) + '\n');
  const places = lines.flatMap((line) => line.places);
  const notFound = (place: Place) => place.marked.length === 0;
  console.log(
    `${lines.length} lines, ${places.length} places, ` +
      `${new Set(places.flatMap(({ verses }) => verses)).size} verses`,
  );
  console.log(
    `${places.filter(notFound).length} places not found in their line's words, ` +
      `in ${lines.filter((line) => line.places.some(notFound)).length} lines`,
  );
}

await main();
