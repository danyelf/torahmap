import { describe, expect, it } from 'vitest';
import { dayLink } from '../src/dayPicker.ts';

describe('dayLink', () => {
  it('swaps the day and drops the square, pan and zoom', () => {
    expect(
      dayLink('?day=shabbat&search=x&overlay=sources&at=maariv.3&x=1&y=2&zoom=2', 'yom-kippur'),
    ).toBe('?day=yom-kippur&search=x&overlay=sources');
  });

  it('names the day when the link had none', () => {
    expect(dayLink('', 'shabbat')).toBe('?day=shabbat');
    expect(dayLink('?search=x', 'shabbat')).toBe('?search=x&day=shabbat');
  });
});
