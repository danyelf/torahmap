import { describe, expect, it } from 'vitest';
import { dayLink, fillDayPicker } from '../src/dayPicker.ts';

describe('dayLink', () => {
  it('swaps the day and drops the square and the camera', () => {
    expect(
      dayLink(
        '?day=shabbat&search=x&overlay=sources&at=maariv.3&x=1&y=2&zoom=2&story=s&stop=t',
        'yom-kippur',
        'at',
      ),
    ).toBe('?day=yom-kippur&search=x&overlay=sources');
  });

  it('names the day when the link had none', () => {
    expect(dayLink('', 'shabbat', 'at')).toBe('?day=shabbat');
    expect(dayLink('?search=x', 'shabbat', 'at')).toBe('?search=x&day=shabbat');
  });
});

describe('fillDayPicker', () => {
  it('builds each link from the address as the list opens', () => {
    history.replaceState(null, '', '/liturgy/?day=shabbat');
    const title = document.createElement('div');
    document.body.append(title);
    fillDayPicker(title, 'shabbat', 'at');

    history.replaceState(null, '', '/liturgy/?day=shabbat&search=lord&overlay=sources&at=maariv.3');
    title.querySelector('button')!.click();

    const href = title.querySelector<HTMLAnchorElement>('a[data-day="yom-kippur"]')!.href;
    expect(new URL(href).search).toBe('?day=yom-kippur&search=lord&overlay=sources');
  });
});
