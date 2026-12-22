// What to offer a reader whose English search found nothing: words of the text
// that sound like what they typed.
import {
  isHebrew,
  soundOfName,
  soundOfPointed,
  soundWithVowels,
  stripNikkud,
} from '@torahmap/hebrew';
import type { TextIndex } from '@torahmap/search';
import { ENGLISH, HEBREW } from '@torahmap/kit/controls/language.ts';
import { isSearchableWord, memoByValue } from '@torahmap/utils';
import { wordsRead } from './dictionary.ts';

const MOST_OFFERED = 3;

const lettersOf = (text: string): string =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

function countEach(words: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

interface Name {
  name: string;
  letters: string;
  sound: string;
  count: number;
}

const ENGLISH_WORD = /\p{L}[\p{L}\p{M}]*(?:-\p{L}[\p{L}\p{M}]*)*/gu;

/** The names in the translation: the words it never writes without a capital. */
const namesOf = memoByValue((index: TextIndex): Name[] => {
  const counts = countEach(
    index.entries.flatMap(({ text }) => text[ENGLISH]?.match(ENGLISH_WORD) ?? []),
  );
  return [...counts]
    .filter(([word]) => /^\p{Lu}/u.test(word) && word.length > 2 && !counts.has(word.toLowerCase()))
    .map(([name, count]) => {
      const letters = lettersOf(name);
      return { name, letters, sound: soundOfName(letters), count };
    });
});

/** How many letters must be added, dropped or changed to make `a` into `b`. */
function lettersApart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/**
 * Names that sound the same and differ in at most 3 of 7 letters, nearest first. Sound alone
 * offers Hul for hell, and a letter off alone offers Jebus for jesus.
 */
function namesLike(index: TextIndex, typed: string): string[] {
  const letters = lettersOf(typed);
  if (!letters) return [];
  const sound = soundOfName(letters);
  return namesOf(index)
    .filter((name) => name.sound === sound)
    .map((name) => ({ ...name, apart: lettersApart(letters, name.letters) }))
    .filter(({ apart }) => apart <= (letters.length * 3) / 7)
    .sort((a, b) => a.apart - b.apart || b.count - a.count)
    .map(({ name }) => name);
}

interface SaidWord {
  /** As a reader types it, without points. */
  plain: string;
  sound: string;
}

/** Every verse's Hebrew words, with how each is said. */
const saidVersesOf = memoByValue((index: TextIndex): SaidWord[][] => {
  const said = new Map<string, SaidWord>();
  const sayWord = (word: string): SaidWord => {
    let known = said.get(word);
    if (!known) {
      known = { plain: stripNikkud(word), sound: soundOfPointed(word) };
      said.set(word, known);
    }
    return known;
  };
  return index.entries.map(({ text }) =>
    wordsRead(text[HEBREW] ?? '').map(({ word }) => sayWord(word)),
  );
});

/** The Hebrew words, or for a phrase the runs of them, said as `typed` is spelled, commonest first. */
function hebrewSaidLike(index: TextIndex, typed: string): string[] {
  const words = typed.split(/[\s-]+/).map(lettersOf);
  // Without vowels there is no sound to go by: YHWH would offer יחבה.
  if (!words.every((word) => /[aeiou]/.test(word))) return [];
  const sounds = words.map(soundWithVowels);
  const found = saidVersesOf(index).flatMap((verse) =>
    verse.flatMap((_, at) =>
      sounds.every((sound, i) => verse[at + i]?.sound === sound)
        ? [
            verse
              .slice(at, at + sounds.length)
              .map(({ plain }) => plain)
              .join(' '),
          ]
        : [],
    ),
  );
  return [...countEach(found)]
    .filter(([words]) => isSearchableWord(words))
    .sort((a, b) => b[1] - a[1])
    .map(([words]) => words);
}

/** Hebrew first: where both offer something, the Hebrew is likelier what was meant. */
export function wordsToTry(index: TextIndex, typed: string): string[] {
  const text = typed.trim();
  if (isHebrew(text) || !isSearchableWord(text)) return [];
  return [...hebrewSaidLike(index, text), ...namesLike(index, text)].slice(0, MOST_OFFERED);
}
