import { describe, it, expect } from 'vitest';
import { hostedUrl, LITURGY } from '@torahmap/site';

describe('hostedUrl', () => {
  it('names the text’s own host in a live build', () => {
    expect(hostedUrl(LITURGY, '?day=shabbat', true)).toBe(
      'https://liturgy.torahmap.org/?day=shabbat',
    );
  });

  it('stays on the page’s own host otherwise', () => {
    expect(hostedUrl(LITURGY, '?day=shabbat', false)).toBe('/liturgy/?day=shabbat');
  });
});
