import { describe, expect, it } from 'vitest';
import { checkLines, readSections } from '../sections.ts';

const TEXT = `
# A comment.
## Morning
First, Hodu
= First, Akedah
- First, Hodu, line 2  # not said
> First, Hodu, line 1, Psalms 1:2: אבג דהז
## Noon
- Second, Alenu
`;

describe('readSections', () => {
  it('reads each section under its part, whether it is said and whether as one block', () => {
    const { parts, sections } = readSections(TEXT);
    expect(parts).toEqual(['Morning', 'Noon']);
    expect(sections).toEqual([
      { name: 'First, Hodu', part: 0, kept: true, block: false },
      { name: 'First, Akedah', part: 0, kept: true, block: true },
      { name: 'Second, Alenu', part: 1, kept: false, block: false },
    ]);
  });

  it('reads the lines left out, and the words named for a verse of a line', () => {
    const { leftOut, named } = readSections(TEXT);
    expect(leftOut).toEqual(new Set(['First, Hodu 2']));
    expect(named).toEqual(new Map([['First, Hodu 1', new Map([['Psalms.1.2', 'אבג דהז']])]]));
  });

  it.each(['- Third, Hodu, line 1', '> Third, Hodu, line 1, Psalms 1:2: אבג'])(
    'stops at a line of a section it does not list: %s',
    (entry) => {
      expect(() => readSections(`${TEXT}${entry}`)).toThrow('Third, Hodu');
    },
  );

  it('stops at an entry it cannot read', () => {
    expect(() => readSections(`${TEXT}> First, Hodu, Psalms 1:2`)).toThrow('Psalms 1:2');
  });
});

describe('checkLines', () => {
  const { named } = readSections(TEXT);

  it('stops at words named for a line that quotes nothing', () => {
    expect(() => checkLines(named, new Set(['First, Hodu 1']))).not.toThrow();
    expect(() => checkLines(named, new Set(['First, Hodu 3']))).toThrow('First, Hodu 1');
  });
});
