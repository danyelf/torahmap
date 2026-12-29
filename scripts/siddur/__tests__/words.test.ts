import { describe, expect, it } from 'vitest';
import { lettersOf, quoteIn, saidOrder, sentenceEnds, wordsFrom, wordsOf } from '../words.ts';

const split = (text: string) => text.split(' ');

describe('wordsOf', () => {
  it('leaves out the directions, and the marks around them', () => {
    expect(
      wordsOf('<em><small>חזן:</small></em> - אַנְעִים <br><em><small>כאן</small></em> זְמִירות'),
    ).toEqual(['אַנְעִים', 'זְמִירות']);
    expect(
      wordsOf('<em><small>כְּשֶׁחָל יו"ט בְּיוֹם חֹל אוֹמְרִים:</small></em><br>הַמֵּאִיר'),
    ).toEqual(['הַמֵּאִיר']);
    expect(wordsOf('ג"פ - ה\' צְבָאות')).toEqual(["ה'", 'צְבָאות']);
  });

  it('keeps what a direction says to say', () => {
    expect(wordsOf('רַבָּא. <small><em>ועונים: </em> אמן</small> בְּעָלְמָא')).toEqual([
      'רַבָּא.',
      'אמן',
      'בְּעָלְמָא',
    ]);
    expect(wordsOf('<small><em>קהל:<em> קַבֵּל </em></em></small>תִּתְקַבַּל')).toEqual([
      'קַבֵּל',
      'תִּתְקַבַּל',
    ]);
    expect(wordsOf('<em><small>מודים דרבנן: מודִים אֲנַחְנוּ</small></em>')).toEqual([
      'מודִים',
      'אֲנַחְנוּ',
    ]);
  });

  it('keeps small words that are said, and the place of a name', () => {
    expect(wordsOf('שֶׁבַּשָּׁמַיִם <em><small>חַי וְקַיָּם</small></em>')).toEqual([
      'שֶׁבַּשָּׁמַיִם',
      'חַי',
      'וְקַיָּם',
    ]);
    expect(wordsOf('יַעֲמד <em><small>פלוני בן פלוני</small></em> הַכּהֵן')).toEqual([
      'יַעֲמד',
      'פלוני',
      'בן',
      'פלוני',
      'הַכּהֵן',
    ]);
  });

  it('leaves out what is said only in the Ten Days of Repentance', () => {
    expect(wordsOf('שָׁלום <small><em>בעשרת ימי תשובה: </em>השלום</small> בִּמְרומָיו')).toEqual([
      'שָׁלום',
      'בִּמְרומָיו',
    ]);
  });
});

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

  it('leaves unmarked a pair of a verse’s words that comes again apart from the verse', () => {
    const marked = (line: string, ...verses: string[]) =>
      wordsFrom(split(line), verses).flatMap((mark, i) => (mark ? [i] : []));
    expect(marked('ב ג . א ב ג ד', 'א ב ג ד')).toEqual([3, 4, 5, 6]);
    // Right after the verse too, where another begins alike.
    expect(marked('א ב ג ד ה א ב ק', 'א ב ג ד ה')).toEqual([0, 1, 2, 3, 4]);
  });

  it('marks a verse said twice both times, and one said in two parts in both', () => {
    expect(wordsFrom(split('א ב ג . א ב ג'), ['א ב ג'])).toEqual([
      true,
      true,
      true,
      false,
      true,
      true,
      true,
    ]);
    expect(wordsFrom(split('א ב ג ד . ה ז'), ['א ב ג ד ה ז'])).toEqual([
      true,
      true,
      true,
      true,
      false,
      true,
      true,
    ]);
  });

  it('marks each verse of several, however short beside the others', () => {
    expect(wordsFrom(split('א ב ג ד ה . ז ח'), ['א ב ג ד ה', 'ז ח'])).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
      true,
      true,
    ]);
  });

  it('marks words the line recasts, near each other but not side by side', () => {
    expect(wordsFrom(split('יֶעֱרַב נָא שיחִי'), ['יֶעֱרַ֣ב עָלָ֣יו שִׂיחִ֑י'])).toEqual([
      true,
      false,
      true,
    ]);
  });
});

describe('sentenceEnds', () => {
  const ends = (line: string, ...sentences: string[]) => sentenceEnds(sentences)(split(line));

  it('are at each colon, and at a period where a sentence of the liturgy ends', () => {
    expect(ends('א ב ג. ד ה ז. ח ט: כ ל', 'ק א ב ג', 'ד ה ז, ח ט')).toEqual([2, 7]);
  });

  it('are at a colon that a bracket closes after', () => {
    expect(ends('א [ב ג:] ד ה')).toEqual([2]);
  });

  it('are at the end of the line, unless it breaks off', () => {
    expect(ends('א ב. ג ד.')).toEqual([3]);
    expect(ends('א ב. ג ד')).toEqual([]);
  });

  it('meet the liturgy however it spells the words', () => {
    expect(ends("אֲדון עולָם ה'. כל עוד", 'אֲדוֹן־עוֹלָם יהוה')).toEqual([2]);
  });

  it('are at no period after a word or two, which may end anything', () => {
    expect(ends('א ב. ג ד', 'א ב')).toEqual([]);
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

  it('puts a place whose words are named where they fall', () => {
    const named = new Map([['C', 'ז ח']]);
    const line = split('ק ר . ז ח . א ב');
    expect(saidOrder(line, [['A'], ['C']], (id) => texts[id], named)).toEqual([['C'], ['A']]);
  });

  it('stops at words named for a verse that begins no place of the line', () => {
    const named = new Map([['D', 'א ב']]);
    expect(() => saidOrder(said, [['A']], (id) => texts[id], named)).toThrow('D');
  });
});

describe('quoteIn', () => {
  it('marks the words named and no others, however either is pointed', () => {
    const quote = quoteIn(split("שֵׁם ה' . הַסּומֵךְ נופְלִים"), ['שם ה'], 'הסומך נפלים');
    expect(quote).toEqual({ marked: [false, false, false, true, true], at: 3 });
  });

  it('stops at words named that the line does not hold', () => {
    expect(() => quoteIn(split('א ב ג'), ['א ב'], 'ב ד')).toThrow('ב ד');
  });
});
