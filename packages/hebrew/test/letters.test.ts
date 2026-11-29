// One rule decides where a word ends, so the three readers of Hebrew text
// agree. These are the cases a rule per reader would split them on.

import { describe, it, expect } from 'vitest';
import {
  isHebrew,
  isWordSeparator,
  mapStrippedRangeToOriginal,
  mapStrippedToOriginal,
  splitIntoWords,
  stripNikkud,
} from '../src/index.ts';

const GENESIS_1_1_END = 'אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃';

describe('where a word ends', () => {
  it('breaks on the four Hebrew separators, not only on space and maqaf', () => {
    expect(isWordSeparator('־')).toBe(true); // maqaf
    expect(isWordSeparator('׀')).toBe(true); // paseq
    expect(isWordSeparator('׃')).toBe(true); // sof pasuq
    expect(isWordSeparator('׆')).toBe(true); // nun hafukha
    expect(isWordSeparator('ָ')).toBe(false); // qamats is a point
    expect(isWordSeparator('א')).toBe(false);
  });

  it('does not leave the sof pasuq attached to the last word of a verse', () => {
    const words = splitIntoWords(stripNikkud(GENESIS_1_1_END));
    expect(words.map((w) => w.word)).toEqual(['את', 'השמים', 'ואת', 'הארץ']);
  });

  it('breaks on whitespace outside the Hebrew block too', () => {
    expect(splitIntoWords('אב\u3000גד\u2028הו').map((w) => w.word)).toEqual(['אב', 'גד', 'הו']);
  });

  it('splits a maqaf-joined pair into two words', () => {
    expect(splitIntoWords('את־יצחק').map((w) => w.word)).toEqual(['את', 'יצחק']);
  });

  it('reports positions in the text it was given', () => {
    const [first, second] = splitIntoWords('אב גד');
    expect([first.start, first.end]).toEqual([0, 2]);
    expect([second.start, second.end]).toEqual([3, 5]);
  });
});

describe('the grapheme joiner Sefaria writes inside Jerusalem', () => {
  // U+034F renders as nothing and nobody types it. Stripping it without also
  // counting it when a position is mapped back would shift every mark after it.
  const JERUSALEM = 'יְרוּשָׁלַ֗͏ִם';

  it('is dropped along with the points', () => {
    expect(stripNikkud(JERUSALEM)).toBe('ירושלם');
  });

  it('is counted when a position past it is mapped back', () => {
    // The word after Jerusalem is what catches a mapping that has drifted: a
    // joiner dropped but not counted leaves every later position short by one.
    const text = `${JERUSALEM} שָׁלוֹם`;
    const at = stripNikkud(text).indexOf('שלום');

    expect(stripNikkud(text.slice(mapStrippedToOriginal(text, at)))).toBe('שלום');
  });
});

describe('stripping the points', () => {
  it('keeps final forms', () => {
    expect(stripNikkud('שָׁלוֹם')).toBe('שלום');
  });
});

describe('is this Hebrew?', () => {
  it('is when the text holds a Hebrew letter', () => {
    expect(isHebrew('אב')).toBe(true);
    expect(isHebrew('the ארץ')).toBe(true);
    expect(isHebrew('earth')).toBe(false);
  });

  it('is not for points or punctuation alone', () => {
    expect(isHebrew('\u05B0\u05B1')).toBe(false);
    expect(isHebrew('׃')).toBe(false);
  });
});

describe('mapping a stretch back to the pointed text', () => {
  const text = 'וַיִּקְרָ֖א אֶל־מֹשֶׁ֑ה וַיְדַבֵּ֤ר יְהֹוָה֙ אֵלָ֔יו';
  const marked = (word: string) => {
    const at = stripNikkud(text).indexOf(word);
    const { start, end } = mapStrippedRangeToOriginal(text, { start: at, end: at + word.length });
    return text.slice(start, end);
  };

  it('keeps the points and accents on the last letter', () => {
    expect(marked('יהוה')).toBe('יְהֹוָה֙');
    expect(marked('משה')).toBe('מֹשֶׁ֑ה');
  });

  it('keeps the points on the first letter and none of the letter before', () => {
    expect(marked('אל')).toBe('אֶל');
    expect(marked('ויקרא')).toBe('וַיִּקְרָ֖א');
  });

  it('keeps a stretch inside a word to the letters it covers', () => {
    expect(marked('קר')).toBe('קְרָ֖');
  });
});
