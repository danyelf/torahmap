import { describe, expect, it } from 'vitest';
import { lettersOf, saidOrder, wordsFrom } from '../words.ts';

const split = (text: string) => text.split(' ');

describe('lettersOf', () => {
  it('reads a word alike however it is pointed or spelled, and the Name however it is written', () => {
    expect(lettersOf('שֶׁעומְדִים')).toBe(lettersOf('שֶׁ֣֭עֹמְדִים'));
    expect(lettersOf('יְהֹוָ֑ה')).toBe('ה');
    expect(lettersOf("ה'.")).toBe('ה');
  });
});

describe('wordsFrom', () => {
  it('marks a word the Tanakh writes as two joined by a maqaf, and words it joins', () => {
    const verse = 'הַ֥לְלוּ־יָ֨הּ ׀ הַֽ֭לְלוּ אֶת־שֵׁ֣ם יְהֹוָ֑ה';
    expect(wordsFrom(split("הַלְלוּיָהּ. הַלְלוּ אֶת שֵׁם ה'"), [verse])).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  it('marks a word spelled with a vav the Tanakh leaves out', () => {
    expect(wordsFrom(split('שֶׁעומְדִים בְּבֵית'), ['שֶׁ֣֭עֹמְדִים בְּבֵ֣ית'])).toEqual([
      true,
      true,
    ]);
  });

  it('leaves a single word in common unmarked', () => {
    expect(wordsFrom(split('אבג דהז חטכ'), ['למנ דהז סעפ'])).toEqual([false, false, false]);
  });

  it('marks words the line recasts, near each other but not side by side', () => {
    expect(wordsFrom(split('יֶעֱרַב נָא שיחִי'), ['יֶעֱרַ֣ב עָלָ֣יו שִׂיחִ֑י'])).toEqual([
      true,
      false,
      true,
    ]);
  });
});

describe('saidOrder', () => {
  const said = split('ב ג . א ב');
  const texts: Record<string, string> = { A: 'א ב', B: 'ב ג', C: 'ק ר' };

  it('puts the places in the order their words are said, and those not found last', () => {
    expect(saidOrder(said, [['C'], ['A'], ['B']], (id) => texts[id])).toEqual([
      ['B'],
      ['A'],
      ['C'],
    ]);
  });

  it('passes over a pair of a place’s words that falls before the rest of them by chance', () => {
    const line = split('א ב . ד ה . ז א ב ג');
    const verses: Record<string, string> = { long: 'ז א ב ג', short: 'ד ה' };
    expect(saidOrder(line, [['long'], ['short']], (id) => verses[id])).toEqual([
      ['short'],
      ['long'],
    ]);
  });

  it('takes the first of two sayings much alike', () => {
    const line = split('א ב . ד ה . א ב ג');
    const verses: Record<string, string> = { twice: 'א ב ג', once: 'ד ה' };
    expect(saidOrder(line, [['once'], ['twice']], (id) => verses[id])).toEqual([
      ['twice'],
      ['once'],
    ]);
  });

  it('goes by a place’s first verse, where the hop lands', () => {
    const line = split('ד ה ז ח . א ב . ק ר');
    const verses: Record<string, string> = { one: 'ק ר', two: 'ד ה ז ח', other: 'א ב' };
    expect(saidOrder(line, [['one', 'two'], ['other']], (id) => verses[id])).toEqual([
      ['other'],
      ['one', 'two'],
    ]);
  });
});
