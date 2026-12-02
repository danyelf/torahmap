import { describe, it, expect } from 'vitest';
import { dictionaryWords, type ParseAndLexicon } from '../../../src/overlays/echoes/words';
import type { LexiconFile } from '../../../src/search/search';

const AND = 0;
const THE = 1;
const HOUSE = 2;
const IN = 3;
const SAY = 4;
const IF = 5;

const lexicon: LexiconFile = {
  source: 'test',
  lexemes: [
    ['W', 'וְ', 'and', 'conj', 'heb', '', ''],
    ['H', 'הַ', 'the', 'art', 'heb', '', ''],
    ['BJT/', 'בַּיִת', 'house', 'subs', 'heb', 'בית', ''],
    ['B', 'בְּ', 'in', 'prep', 'heb', 'בו', ''],
    ['>MR[', 'אמר', 'say', 'verb', 'heb', 'אמר', ''],
    ['>M', 'אִם', 'if', 'conj', 'heb', 'אם', ''],
  ],
};

const dictionary = (
  verses: ParseAndLexicon['parse']['verses'],
  realigned: ParseAndLexicon['parse']['realigned'] = {},
): ParseAndLexicon => ({ parse: { verses, realigned }, lexicon });

const morphemes = (...ids: number[]) => ids.map((id) => [id, 0] as [number, number]);

describe('dictionaryWords', () => {
  it('reads each word as its dictionary words, without the attached "and" and "the"', () => {
    const parse = dictionary({
      'Genesis.1.1': [morphemes(AND, SAY, THE, HOUSE, IN, HOUSE), [2, 2, 2], []],
    });
    expect(dictionaryWords(parse, 'Genesis.1.1', 'וַיֹּאמֶר הַבַּיִת בְּבֵית')).toEqual([
      `${SAY}`,
      `${HOUSE}`,
      `${IN}+${HOUSE}`,
    ]);
  });

  it('keeps a conjunction that is a word of its own', () => {
    const parse = dictionary({ 'Genesis.1.1': [morphemes(IF, HOUSE), [1, 1], []] });
    expect(dictionaryWords(parse, 'Genesis.1.1', 'אִם בַּיִת')).toEqual([`${IF}`, `${HOUSE}`]);
  });

  it('reads the words the parse lines up anew where the page divides the verse differently', () => {
    const parse = dictionary(
      { 'Genesis.1.1': [morphemes(HOUSE), [1], []] },
      {
        'Genesis.1.1': [[SAY], [THE, HOUSE]],
      },
    );
    expect(dictionaryWords(parse, 'Genesis.1.1', 'אמר הבית')).toEqual([`${SAY}`, `${HOUSE}`]);
  });

  it('keeps the spelling, without points, where the parse does not line up or is not in', () => {
    const parse = dictionary({ 'Genesis.1.1': [morphemes(HOUSE), [1], []] });
    expect(dictionaryWords(parse, 'Genesis.1.1', 'הַבַּיִת בְּבֵית')).toEqual(['הבית', 'בבית']);
    expect(dictionaryWords(null, 'Genesis.1.1', 'הַבַּיִת')).toEqual(['הבית']);
  });
});
