// The words of a line of the siddur, which of them come from which verse, and so the order a line
// says its verses in.

const POINT = /[\u05B0-\u05BC]/;
// Directions the source writes as plain text: silently, three times, reader and congregation, and
// the days some lines are for.
const LABELS = new Set(['בלחש', 'ג"פ', 'ג”פ:', 'קו"ח', 'לשבת', 'לחנוכה:', 'לפורים:']);

/**
 * Whether a stretch the source sets in <em> is a direction, a reading of another custom or a number,
 * which it leaves unpointed at the start, rather than words said. The one it points says when to say
 * its line, and "so-and-so, son of so-and-so" stands for a name that is said.
 */
function isDirection(stretch: string): boolean {
  const [first = ''] = stretch.split(/\s+/);
  return (
    first.replace(/[^\u05D0-\u05EA]/g, '') === 'כשחל' || (!POINT.test(first) && first !== 'פלוני')
  );
}

/** The words said in a line of the siddur, without its markup or directions; none for a line it lacks. */
export function wordsOf(text: unknown): string[] {
  if (typeof text !== 'string') return [];
  return (
    text
      .replaceAll('מודים דרבנן: ', '')
      // What takes a word's place in the Ten Days of Repentance.
      .replace(/<small><em>בעשרת ימי תשובה.*?<\/small>/g, ' ')
      // Some <em> are closed by another opening one.
      .replace(/<em>(.*?)<\/?em>/g, (_, inside: string) => {
        const stretch = inside.replace(/<[^>]*>/g, ' ').trim();
        return isDirection(stretch) ? ' ' : ` ${stretch} `;
      })
      .replace(/<[^>]*>/g, ' ')
      .split(/\s+/)
      .filter((word) => /[\u05D0-\u05EA]/.test(word) && !LABELS.has(word))
  );
}

/**
 * A word's letters alone, so the siddur's spelling meets the Tanakh's: no points or marks, no ו or
 * י, which either may add, and the Name, which the siddur writes ה', as ה.
 */
export const lettersOf = (word: string): string =>
  word
    .replace(/[^\u05D0-\u05EA]/g, '')
    .replace(/יהוה/g, 'ה')
    .replace(/[וי]/g, '');

/** The words a maqaf joins in `word`. */
const partsOf = (word: string): string[] => word.split('\u05BE').map(lettersOf).filter(Boolean);

// The last words of a sentence, by which it is known; fewer are as likely chance.
const LAST_WORDS = 3;
const lastWords = (words: string[]): string | null => {
  const last = words.slice(-LAST_WORDS).flatMap(partsOf).slice(-LAST_WORDS);
  return last.length < LAST_WORDS ? null : last.join(' ');
};

/** Where the sentences of a line of the siddur end, by the last word of each: at a colon; at a period
 *  where one of `sentences`, the liturgy's own, ends too, as the siddur also writes one where they
 *  pause; and with the line, unless it breaks off with no mark. */
export function sentenceEnds(sentences: string[]): (words: string[]) => number[] {
  const known = new Set(sentences.map((sentence) => lastWords(sentence.split(/\s+/))));
  known.delete(null);
  const endsAt = (words: string[], i: number) =>
    words[i].endsWith(':') ||
    (words[i].endsWith('.') && known.has(lastWords(words.slice(0, i + 1)))) ||
    (i === words.length - 1 && /[.\]]$/.test(words[i]));
  return (words) => words.flatMap((_, i) => (endsAt(words, i) ? [i] : []));
}

interface Pair {
  pair: string;
  first: number;
  second: number;
}

/** Each two words side by side in `words`, with the place of the first and of the second. */
function pairsOf(words: string[]): Pair[] {
  const all = words
    .map((word, at) => ({ parts: partsOf(word), at }))
    .filter(({ parts }) => parts.length > 0);
  return all.flatMap(({ parts, at }, i) => {
    const inside = parts.slice(1).map((part, j) => [parts[j], part]);
    const next = all[i + 1];
    // What a maqaf joins the siddur may write as one word, so each side is also read whole.
    const across = next
      ? [parts.at(-1)!, parts.join('')].flatMap((a) =>
          [next.parts[0], next.parts.join('')].map((b) => [a, b]),
        )
      : [];
    return [
      ...inside.map((pair) => ({ pair: pair.join(' '), first: at, second: at })),
      ...across.map((pair) => ({ pair: pair.join(' '), first: at, second: next.at })),
    ];
  });
}

// Words of a verse this near each other, in any order, are taken from it: "יערב נא שיחי" is Psalms
// 104:34's "יערב עליו שיחי".
const NEAR = 3;

/** Which words are near another word of `verses`, for a line that recasts them. */
function recastFrom(words: string[], verses: string[]): boolean[] {
  const theirs = new Set(verses.flatMap((v) => v.split(/\s+/)).flatMap(partsOf));
  const letters = words.map(lettersOf);
  const shares = (i: number) => theirs.has(letters[i]);
  return letters.map(
    (word, i) =>
      shares(i) &&
      letters.some((other, j) => other !== word && Math.abs(i - j) <= NEAR && shares(j)),
  );
}

const follows = (last: Pair, next: Pair) => next.first === last.first || next.first === last.second;

/** The stretches of a line that go through a verse in its order: the places of their words, in the
 *  line and in the verse. A single word in common is as likely chance. */
function stretchesOf(words: string[], verse: string): { line: Set<number>; verse: Set<number> }[] {
  const theirs = pairsOf(verse.split(/\s+/));
  const stretches: { ours: Pair; its: Pair }[][] = [];
  for (const ours of pairsOf(words)) {
    for (const its of theirs) {
      if (its.pair !== ours.pair) continue;
      const open = stretches.find((pairs) => {
        const last = pairs.at(-1)!;
        return follows(last.ours, ours) && follows(last.its, its);
      });
      if (open) open.push({ ours, its });
      else stretches.push([{ ours, its }]);
    }
  }
  const places = (pairs: Pair[]) => new Set(pairs.flatMap(({ first, second }) => [first, second]));
  return stretches.map((pairs) => ({
    line: places(pairs.map(({ ours }) => ours)),
    verse: places(pairs.map(({ its }) => its)),
  }));
}

/** The words of a line that say `verse`. A short stretch of words a longer one has said already is
 *  chance, or another verse that shares them; one over half as long as the longest says it again. */
function wordsSaying(words: string[], verse: string): number[] {
  const stretches = stretchesOf(words, verse).sort((a, b) => b.line.size - a.line.size);
  const said = new Set<number>();
  return stretches.flatMap(({ line, verse: its }) => {
    const again = line.size > stretches[0].line.size / 2;
    if (!again && [...its].every((w) => said.has(w))) return [];
    for (const w of its) said.add(w);
    return [...line];
  });
}

/**
 * Which of a line's words it takes from `verses`: those in a pair of words side by side in one of
 * them, or, where there are none, words of theirs near each other.
 */
export function wordsFrom(words: string[], verses: string[]): boolean[] {
  const from = new Set(verses.flatMap((verse) => wordsSaying(words, verse)));
  return from.size > 0 ? words.map((_, i) => from.has(i)) : recastFrom(words, verses);
}

/**
 * Where a line first quotes something: the start of the first run of marked words over half as long
 * as the longest, since a shorter one is as likely a pair of common words (כי לעולם). -1 for none.
 */
function quoteStart(marked: boolean[]): number {
  const runs: { start: number; length: number }[] = [];
  marked.forEach((mark, i) => {
    if (!mark) return;
    if (marked[i - 1]) runs.at(-1)!.length++;
    else runs.push({ start: i, length: 1 });
  });
  const longest = Math.max(...runs.map(({ length }) => length));
  return runs.find(({ length }) => length > longest / 2)?.start ?? -1;
}

/** The words of a line that quote a place, and where they start, -1 where they are not found. */
export interface Quote {
  marked: boolean[];
  at: number;
}

/** The words `named` as the quote of a place; throws when the line does not hold them in a row. */
function namedQuote(words: string[], named: string): Quote {
  const theirs = named.split(/\s+/).map(lettersOf);
  const letters = words.map(lettersOf);
  const at = letters.findIndex((_, i) => theirs.every((word, j) => letters[i + j] === word));
  if (at < 0) throw new Error(`The line does not hold the words named for a verse: "${named}"`);
  return { marked: words.map((_, i) => i >= at && i < at + theirs.length), at };
}

/**
 * Where in a line a place is quoted: at the words `named` for it, or where its first verse is, as
 * that is where its hop lands, or else any of its verses.
 */
export function quoteIn(words: string[], verses: string[], named?: string): Quote {
  if (named !== undefined) return namedQuote(words, named);
  const marked = wordsFrom(words, verses);
  const first = quoteStart(wordsFrom(words, verses.slice(0, 1)));
  return { marked, at: first >= 0 ? first : quoteStart(marked) };
}

/**
 * `places` by where the line says them; those not found after, in the order given. `named` holds the
 * words that quote a place, by its first verse, and throws for a verse that begins none.
 */
export function saidOrder(
  words: string[],
  places: string[][],
  hebrewOf: (id: string) => string,
  named: ReadonlyMap<string, string> = new Map(),
): string[][] {
  for (const verse of named.keys()) {
    if (!places.some(([first]) => first === verse))
      throw new Error(`Words are named for ${verse}, which begins no place of its line`);
  }
  const located = places.map((verses) => ({
    verses,
    at: quoteIn(words, verses.map(hebrewOf), named.get(verses[0])).at,
  }));
  return [
    ...located.filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at),
    ...located.filter(({ at }) => at < 0),
  ].map(({ verses }) => verses);
}
