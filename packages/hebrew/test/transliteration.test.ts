import { describe, it, expect } from 'vitest';
import { soundOfName, soundOfPointed, soundWithVowels } from '../src/index.ts';

const alike = (...words: string[]) => new Set(words.map(soundOfName)).size === 1;

describe('soundOfName', () => {
  it('writes the usual spellings of one name alike', () => {
    expect(alike('berakhot', 'brachot', 'berachos')).toBe(true);
    expect(alike('shabbat', 'shabbos')).toBe(true);
    expect(alike('pesachim', 'pesahim')).toBe(true);
    expect(alike('chullin', 'hullin')).toBe(true);
    expect(alike('kiddushin', 'qiddushin')).toBe(true);
    expect(alike('sukkah', 'succah', 'suka')).toBe(true);
    expect(alike('megillah', 'megila')).toBe(true);
    expect(alike('taanit', 'taanis')).toBe(true);
  });

  it('writes a Hebrew name alike with or without its vowel letters and final forms', () => {
    expect(alike('חולין', 'חלין', 'חלינ')).toBe(true);
  });

  it('keeps different names apart', () => {
    expect(alike('shabbat', 'sotah')).toBe(false);
    expect(alike('berakhot', 'bekhorot')).toBe(false);
  });
});

describe('soundOfPointed', () => {
  it('says a pointed word as a reader spells it in English letters', () => {
    const said = {
      'הִנֵּֽנִי': 'hineni',
      'צַדִּ֛יק': 'tzadik',
      'צָרַ֙עַת֙': 'tzaraat',
      'תּוֹשָׁ֥ב': 'toshav',
      'מוֹרָשָׁ֖ה': 'morasha',
      'פִּֽינְחָ֨ס': 'pinchas',
      'יִשְׂרָאֵ֖ל': 'yisrael',
      'מֶ֔לֶךְ': 'melech',
      'חׇכְמָ֥ה': 'chochmah',
      'בְּרֵאשִׁ֖ית': 'bereishit',
      'ר֣וּחַ': 'ruach',
      'מָשִׁ֥יחַ': 'mashiach',
      'שִׁ֥יר': 'shir',
      'פָּנָ֖יו': 'panav',
    };
    for (const [pointed, typed] of Object.entries(said))
      expect(soundOfPointed(pointed), typed).toBe(soundWithVowels(typed));
  });

  it('allows the e of a first shva to be written or not', () => {
    expect(soundWithVowels('bracha')).toBe(soundOfPointed('בְּרָכָ֑ה'));
    expect(soundWithVowels('beracha')).toBe(soundOfPointed('בְּרָכָ֑ה'));
  });

  it('keeps words with other vowels apart', () => {
    expect(soundOfPointed('חֲנָ֣נִי')).not.toBe(soundWithVowels('hineni'));
  });
});
