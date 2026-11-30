import { describe, it, expect } from 'vitest';
import { parseComment } from '../../../src/overlays/references/citations';

describe('A comment read from its reference', () => {
  it('is on the verse its first two numbers name, in the book its work is on', () => {
    expect(parseComment('Ibn Ezra on Exodus 2:2:3')).toEqual({
      work: 'Ibn Ezra on Exodus',
      place: 'Exodus 2:2',
      verse: 'Exodus.2.2',
      url: 'https://www.sefaria.org/Ibn_Ezra_on_Exodus.2.2.3',
    });
  });

  it('takes the book from the last section of a work on several', () => {
    expect(parseComment('Abarbanel on Torah, Deuteronomy 10:12:10')).toMatchObject({
      work: 'Abarbanel on Torah, Deuteronomy',
      verse: 'Deuteronomy.10.12',
    });
  });

  it('is on the first verse of a range', () => {
    expect(parseComment('Rashi on Exodus 26:1-6').verse).toBe('Exodus.26.1');
  });

  it('is on no verse when it is on an introduction or a whole chapter', () => {
    expect(parseComment('Ibn Ezra on Genesis, Introduction 19')).toMatchObject({
      verse: null,
      place: 'Genesis, Introduction 19',
    });
    expect(parseComment('Rashi on Exodus 1').verse).toBeNull();
    expect(parseComment('Ramban on Job, Introduction')).toMatchObject({
      work: 'Ramban on Job, Introduction',
      verse: null,
    });
  });
});
