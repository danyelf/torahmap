import { describe, it, expect } from 'vitest';
import { hostedUrl, LITURGY, SIDDUR } from '@torahmap/site';

describe('hostedUrl', () => {
  it('names the text’s own host in a live build', () => {
    expect(hostedUrl(LITURGY, '?day=shabbat', true)).toBe(
      'https://liturgy.torahmap.org/?day=shabbat',
    );
  });

  it('names the site’s address for a text without a host of its own', () => {
    expect(hostedUrl({ ...SIDDUR, hosts: [] }, '?at=5', true)).toBe(
      'https://torahmap.org/siddur/?at=5',
    );
  });

  it('stays on the page’s own host otherwise', () => {
    expect(hostedUrl(LITURGY, '?day=shabbat', false)).toBe('/liturgy/?day=shabbat');
  });
});
