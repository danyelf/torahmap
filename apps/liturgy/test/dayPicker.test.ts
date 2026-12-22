import { describe, expect, it } from 'vitest';
import { fillDayPicker } from '../src/dayPicker.ts';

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
