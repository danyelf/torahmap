/**
 * Writes the Liturgy overlay's data: the lines of the Shabbat morning service, in order, each with
 * its part of the service, its section and the Tanakh verses it quotes.
 *
 * Reads the links export References already downloads (scripts/overlays/commentary/refresh.sh) and
 * sections.txt beside this file, which orders the sections, sorts them into the six parts of the
 * service and marks those left out, and the Hebrew of Siddur Ashkenaz (download.sh beside this
 * file), for the opening words of each line. Every link from a kept line to the Tanakh counts, whatever its
 * type; a range counts every verse in it.
 *
 * Also writes the Shabbat Morning story, a stop for each line of the service, which reads the
 * Hebrew of the Tanakh (public/data/all-texts.json) to mark the words a line takes from its verses.
 *
 * Run with: npx tsx scripts/overlays/liturgy/generate.ts
 */

import { createReadStream } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { parseVerseId, verseId } from '@torahmap/link/tanakh';
import { colorToCss } from '@torahmap/utils';
import { LITURGY_HEARD_UP_TO } from '@torahmap/overlay-catalog';
import {
  LITURGY_FILE,
  type LiturgyFile,
  type LiturgyLine,
  runRef,
  runsOf,
} from '@torahmap/tanakh/overlays/liturgy/data.ts';
import { lineColor } from '@torahmap/tanakh/overlays/liturgy/colors.ts';

const SIDDUR = 'Siddur Ashkenaz, Shabbat, ';
const ROOT = new URL('../../../', import.meta.url);
const LINKS_DIR = new URL('data/overlays/commentary/sefaria-links/', ROOT);
const STRUCTURE = new URL('public/data/tanakh-structure.json', ROOT);
const TANAKH_TEXT = new URL('public/data/all-texts.json', ROOT);
const SECTIONS = new URL('sections.txt', import.meta.url);
const SIDDUR_TEXT = new URL('data/overlays/liturgy/siddur-daat.json', ROOT);
const OUT = new URL(`public/data/${LITURGY_FILE}`, ROOT);
const STORY = new URL('packages/stories/markdown/shabbat-morning.md', ROOT);
// How many words of each line the file keeps, and the story. Where a line's words from its verses
// start later than the story's share, the story starts this many words before them.
const OPENING_WORDS = 6;
const STORY_WORDS = 20;
const LEAD_IN = 3;
// Seconds the story's Play button holds each stop.
const PLAY_SECONDS = 2;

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

const openingOf = (words: string[], n: number) =>
  words.slice(0, n).join(' ') + (words.length > n ? ' …' : '');

/**
 * A word's letters alone, so the siddur's spelling meets the Tanakh's: no points or marks, and the
 * Name, which the siddur writes ה', as ה.
 */
const lettersOf = (word: string) => word.replace(/[^\u05D0-\u05EA]/g, '').replace(/יהוה/g, 'ה');

/**
 * Which of a line's words it takes from `verses`: those in a pair of words side by side in one of
 * them. A single word in common is as likely chance.
 */
function wordsFrom(words: string[], verses: string[]): boolean[] {
  const pairs = new Set<string>();
  for (const verse of verses) {
    const letters = verse
      .split(/[\s\u05BE]+/)
      .map(lettersOf)
      .filter(Boolean);
    for (let i = 1; i < letters.length; i++) pairs.add(`${letters[i - 1]} ${letters[i]}`);
  }
  const letters = words.map(lettersOf);
  const paired = letters.map((w, i) => i > 0 && pairs.has(`${letters[i - 1]} ${w}`));
  return paired.map((p, i) => p || paired[i + 1] === true);
}

/**
 * The stretch of a line the story shows: its first `STORY_WORDS`, or, where its words from its
 * verses start after them, from just before those. The words from the verses are marked.
 */
function excerptOf(words: string[], verses: string[]): string {
  const from = wordsFrom(words, verses);
  const first = from.indexOf(true);
  const start = first > STORY_WORDS - LEAD_IN ? first - LEAD_IN : 0;
  const shown = words.slice(start, start + STORY_WORDS).map((word, i) => {
    const [mark, before, after] = [from[start + i], from[start + i - 1], from[start + i + 1]];
    if (!mark) return word;
    return (
      (before && i > 0 ? '' : '<mark>') + word + (after && i < STORY_WORDS - 1 ? '' : '</mark>')
    );
  });
  return (
    (start > 0 ? '… ' : '') + shown.join(' ') + (words.length > start + STORY_WORDS ? ' …' : '')
  );
}

/**
 * The story: a stop for each line of the service, in order, washed in the line's color on the map,
 * with the verses it quotes and its words in Hebrew, those from the verses marked. A stop names
 * its section where the section starts, and its part where the part starts. The camera holds the
 * whole map, so the only motion is the pointers moving from line to line and the colors filling in
 * part by part.
 */
function storyOf(
  file: LiturgyFile,
  lines: { words: string[] }[],
  hebrewOf: (verse: string) => string,
): string {
  const ids = new Set<string>();
  const stops = file.lines.map(({ part, section, line, verses }, i) => {
    const slug = section
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    // A section said twice, such as Kaddish, counts its second saying on.
    let id = `${slug}_${line}`;
    for (let n = 2; ids.has(id); n++) id = `${slug}_${line}_${n}`;
    ids.add(id);
    const before = file.lines[i - 1];
    const settings = [
      `camera: everything | pin: ${verses[0]} | overlay: liturgy`,
      `upto: ${LITURGY_HEARD_UP_TO[part]} | line: ${i}`,
      `wash: ${colorToCss(lineColor(file, i))}`,
    ].join(' | ');
    const { words } = lines[i];
    const heading = section === before?.section ? '' : `# ${section}\n\n`;
    const partName = part === before?.part ? '' : `**${file.parts[part]}**\n\n`;
    const hebrew = words.length
      ? `\n\n<span lang="he" dir="rtl">${excerptOf(words, verses.map(hebrewOf))}</span>`
      : '';
    return (
      `<!-- stop: ${id} | ${settings} -->\n\n${partName}${heading}` +
      `${runsOf(verses).map(runRef).join(', ')}${hebrew}\n`
    );
  });
  return [
    '---',
    'title: Shabbat Morning',
    'description: The verses of the Tanakh heard in one Shabbat morning service.',
    `play: ${PLAY_SECONDS}`,
    'compact: true',
    '---',
    '',
    '<!-- Written by scripts/overlays/liturgy/generate.ts. Do not edit. -->',
    '',
    stops.join('\n'),
    '<!-- stop: whole | camera: everything | overlay: liturgy | upto: all -->',
    '',
    'Everything one Shabbat morning brings you to.',
    '',
  ].join('\n');
}

async function main(): Promise<void> {
  const { parts, sections, leftOut } = readSections(await readFile(SECTIONS, 'utf-8'));
  const sectionAt = new Map(sections.map((s, i) => [s.name, i]));
  const siddur = JSON.parse(await readFile(SIDDUR_TEXT, 'utf-8')).text.Shabbat;
  const sectionText = (section: string): unknown[] =>
    section.split(', ').reduce((node, key) => node?.[key], siddur) ?? [];
  const lineText = (section: string, line: number): unknown => sectionText(section)[line - 1];
  const tanakh = JSON.parse(await readFile(TANAKH_TEXT, 'utf-8'));
  const hebrewOf = (verse: string): string => {
    const { book, chapter, verse: n } = parseVerseId(verse)!;
    return tanakh[book]?.[chapter]?.[n]?.he ?? '';
  };
  const structure = JSON.parse(await readFile(STRUCTURE, 'utf-8')) as {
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

  const lines: (LiturgyLine & { words: string[] })[] = [...quoted.keys()]
    .sort((a, b) => a - b)
    .flatMap((at) =>
      [...quoted.get(at)!.entries()]
        .sort(([a], [b]) => a - b)
        .map(([line, verses]) => ({
          part: sections[at].part,
          section: sections[at].name.split(', ').slice(-1)[0],
          line,
          opening: openingOf(wordsOf(lineText(sections[at].name, line)), OPENING_WORDS),
          verses: [...verses].sort((a, b) => order.get(a)! - order.get(b)!),
          words: sections[at].block
            ? sectionText(sections[at].name).flatMap(wordsOf)
            : wordsOf(lineText(sections[at].name, line)),
        })),
    );

  const data: LiturgyFile = { parts, lines: lines.map(({ words: _, ...line }) => line) };
  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data) + '\n');
  await writeFile(STORY, storyOf(data, lines, hebrewOf));
  const verses = new Set(lines.flatMap((l) => l.verses));
  console.log(`${lines.length} lines quoting ${verses.size} verses`);
  for (const [i, name] of parts.entries()) {
    const inPart = lines.filter((l) => l.part === i);
    console.log(
      `  ${name}: ${inPart.length} lines, ${new Set(inPart.flatMap((l) => l.verses)).size} verses`,
    );
  }
}

await main();
