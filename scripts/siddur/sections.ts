// sections.txt: what of the siddur is said, in what order, and where a verse is quoted that its
// words do not show.

import { verseId } from '@torahmap/link/tanakh';

export interface Section {
  name: string;
  part: number;
  kept: boolean;
  /** Said as one block: all its verses are its first line's. */
  block: boolean;
}

/** By "<section> <line>", the words that quote a place, by the place's first verse. */
export type NamedWords = Map<string, Map<string, string>>;

/** The parts, the sections, the single lines left out, as "<section> <line>", and the words named. */
export function readSections(text: string): {
  parts: string[];
  sections: Section[];
  leftOut: Set<string>;
  named: NamedWords;
} {
  const parts: string[] = [];
  const sections: Section[] = [];
  const leftOut = new Set<string>();
  const named: NamedWords = new Map();
  const lineOf = (section: string, line: string): string => {
    if (!sections.some((s) => s.name === section))
      throw new Error(`sections.txt names a line of "${section}", which it does not list`);
    return `${section} ${line}`;
  };
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+#.*$/, '').trim();
    const single = /^- (.+), line (\d+)$/.exec(line);
    if (line.startsWith('## ')) parts.push(line.slice(3));
    else if (single) leftOut.add(lineOf(single[1], single[2]));
    else if (line.startsWith('> ')) {
      const entry = /^> (.+), line (\d+), (.+) (\d+):(\d+): (.+)$/.exec(line);
      if (!entry) throw new Error(`Cannot read this line of sections.txt: "${line}"`);
      const [, section, number, book, chapter, verse, words] = entry;
      const at = lineOf(section, number);
      const id = verseId(book, Number(chapter), Number(verse));
      named.set(at, (named.get(at) ?? new Map()).set(id, words));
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
  return { parts, sections, leftOut, named };
}

/** Throws when words are named for a line that is not in `lines`, the lines that quote a verse. */
export function checkLines(named: NamedWords, lines: ReadonlySet<string>): void {
  const stale = [...named.keys()].filter((line) => !lines.has(line));
  if (stale.length > 0)
    throw new Error(`sections.txt names words of lines that quote no verse: ${stale.join('; ')}`);
}
