import { describe, expect, it } from 'vitest';
import { hebrew, hebrewOrEnglish } from '../src/index.ts';

/** The stretches of `text` where `term` stands as whole words. */
function words(language: ReturnType<typeof hebrew>, text: string, term: string): string[] {
  return language
    .wholeWords(language.fold(text), language.fold(term), Infinity)
    .map((r) => text.slice(r.start, r.end));
}

describe('Hebrew whole words', () => {
  it('ends a word at punctuation', () => {
    expect(words(hebrew(), 'דברי רבי אליעזר. וחכמים', 'אליעזר')).toEqual(['אליעזר']);
  });

  it('takes no prefix unless given some', () => {
    expect(words(hebrew(), 'אמר דרבי יוחנן', 'רבי')).toEqual([]);
  });

  it('takes stacked prefixes, marking them with the word', () => {
    expect(words(hebrew({ prefixes: true }), 'אמר דרבי יוחנן וכשרבי', 'רבי')).toEqual([
      'דרבי',
      'וכשרבי',
    ]);
  });

  it('takes prefixes only in the order Hebrew and Aramaic stack them', () => {
    const language = hebrew({ prefixes: true });
    expect(words(language, 'לכיפה ביפה', 'יפה')).toEqual(['ביפה']);
    expect(words(language, 'כשהוא לההוא', 'הוא')).toEqual(['כשהוא']);
    expect(words(language, 'מדרבי לכדרבי', 'רבי')).toEqual(['מדרבי', 'לכדרבי']);
    expect(words(language, 'מבחוץ', 'חוץ')).toEqual(['מבחוץ']);
  });

  it('takes ש or ד only once in a prefix run', () => {
    const language = hebrew({ prefixes: true });
    expect(words(language, 'שיפה ששיפה', 'יפה')).toEqual(['שיפה']);
    expect(words(language, 'דשמואל', 'מואל')).toEqual([]);
  });

  it('needs a word edge before the prefix', () => {
    expect(words(hebrew({ prefixes: true }), 'זרבי', 'רבי')).toEqual([]);
  });

  it('lets only a phrase’s first word take a prefix', () => {
    const language = hebrew({ prefixes: true });
    expect(words(language, 'מקל וחומר', 'קל וחומר')).toEqual(['מקל וחומר']);
    expect(words(language, 'קל ווחומר', 'קל וחומר')).toEqual([]);
  });

  it('claims a term holding a Hebrew letter', () => {
    expect(hebrew().claims('abc')).toBe(false);
    expect(hebrew().claims('רבי')).toBe(true);
  });
});

describe('hebrewOrEnglish', () => {
  it('names text with Hebrew letters as Hebrew, as a text names its languages, and other text as English', () => {
    expect(hebrewOrEnglish('שמות כב')).toBe('he');
    expect(hebrewOrEnglish('Exodus 22')).toBe('en');
  });
});
