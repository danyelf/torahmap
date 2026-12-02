import { describe, it, expect } from 'vitest';
import { verseLink } from '../src/text.ts';

describe('verseLink', () => {
  it('names the Tanakh map’s origin in a live build', () => {
    const url = new URL(verseLink('Genesis.1.1', true), 'https://talmud.torahmap.org/');
    expect(url.origin).toBe('https://torahmap.org');
    expect(url.pathname).toBe('/');
  });

  it('stays on the page’s own host otherwise', () => {
    const url = new URL(verseLink('Genesis.1.1', false), 'https://issue-714.example.dev/talmud/');
    expect(url.origin).toBe('https://issue-714.example.dev');
    expect(url.pathname).toBe('/');
  });
});
