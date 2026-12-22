import { describe, expect, it } from 'vitest';
import { dayLink, squareLink } from '../src/dayLink.ts';

const FULL = '?day=shabbat&search=x&overlay=days&at=maariv.3&x=1&y=2&zoom=2&story=s&stop=t';

/** A link's path and its keys, whatever their order. */
const read = (link: string) => {
  const { pathname, searchParams } = new URL(link, 'https://example.org');
  return { pathname, keys: Object.fromEntries(searchParams) };
};

describe('dayLink', () => {
  it('swaps the day and drops the square and the camera', () => {
    expect(read(dayLink(FULL, 'yom-kippur', 'at'))).toEqual({
      pathname: '/liturgy/',
      keys: { day: 'yom-kippur', search: 'x', overlay: 'days' },
    });
  });

  it('names the day when the link had none', () => {
    expect(read(dayLink('', 'shabbat', 'at')).keys).toEqual({ day: 'shabbat' });
  });
});

describe('squareLink', () => {
  it('names the day and square and keeps the search, overlay and zoom', () => {
    expect(read(squareLink(FULL, 'weekday', 'at', 'minha.7'))).toEqual({
      pathname: '/liturgy/',
      keys: { day: 'weekday', at: 'minha.7', search: 'x', overlay: 'days', zoom: '2' },
    });
  });
});
