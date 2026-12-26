import { describe, expect, it } from 'vitest';
import { readLink, writeLink } from '../src/animated/link.ts';

describe('the siddur’s link', () => {
  it('names a service and a place in it', () => {
    expect(readLink('?at=12')).toEqual({ service: 'shabbat-morning', at: 12 });
  });

  it('opens Shabbat morning at its start for a service or a place it cannot read', () => {
    const start = { service: 'shabbat-morning', at: 0 };
    for (const search of ['', '?service=nope&at=x', '?at=-3', '?at=1.5', '?at=']) {
      expect(readLink(search)).toEqual(start);
    }
  });

  it('reads back what it writes', () => {
    const state = { service: 'shabbat-morning', at: 93 } as const;
    expect(readLink(writeLink(state, ''))).toEqual(state);
  });

  it('keeps other parameters, and drops the place at the start', () => {
    const state = { service: 'shabbat-morning', at: 0 } as const;
    expect(writeLink(state, '?utm_source=mail&at=5')).toBe('?utm_source=mail');
    expect(writeLink(state, '?at=5')).toBe('');
  });
});
