import { describe, expect, it } from 'vitest';
import { dayFrom } from '../src/days.ts';

describe('dayFrom', () => {
  it('reads the day a link names', () => {
    expect(dayFrom('?day=yom-kippur')).toBe('yom-kippur');
    expect(dayFrom('?at=maariv.3&day=shabbat')).toBe('shabbat');
  });

  it('opens the weekday for no day or an unknown one', () => {
    expect(dayFrom('')).toBe('weekday');
    expect(dayFrom('?day=pesach')).toBe('weekday');
  });
});
