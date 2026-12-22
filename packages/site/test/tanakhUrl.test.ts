import { describe, it, expect } from 'vitest';
import { tanakhUrl } from '@torahmap/site';

const from = (page: string, live: boolean) => new URL(tanakhUrl('/?verse=Genesis.1.1', live), page);

describe('tanakhUrl', () => {
  it('names the Tanakh map’s origin in a live build', () => {
    const url = from('https://talmud.torahmap.org/', true);
    expect(url.href).toBe('https://torahmap.org/?verse=Genesis.1.1');
  });

  it('stays on the page’s own host otherwise', () => {
    const url = from('https://preview.example.dev/talmud/', false);
    expect(url.href).toBe('https://preview.example.dev/?verse=Genesis.1.1');
  });
});
