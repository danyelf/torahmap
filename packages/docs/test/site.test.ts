import { describe, expect, it } from 'vitest';
import { buildDocs, DOCS_TEXTS } from '../src/site.ts';

const tanakh = DOCS_TEXTS.find((t) => t.name === 'tanakh')!;

const md = (title: string, order: number, draft: boolean, body = 'Reviewed.') =>
  `---\ntitle: ${title}\norder: ${order}\ndraft: ${draft}\n---\n\n${body}\n`;

const sources = new Map([
  ['index.md', md('Docs', 0, false)],
  ['echoes.md', md('Echoes', 2, false)],
  ['trop.md', md('Trop', 1, true)],
]);

const files = (live: boolean) =>
  buildDocs(tanakh, sources, [], new Set(), new Map(), live)
    .map((d) => d.file)
    .sort();

describe('buildDocs', () => {
  it('leaves draft pages out of a live build', () => {
    expect(files(true)).toEqual(['docs/echoes.html', 'docs/index.html']);
  });

  it('keeps draft pages in a preview build', () => {
    expect(files(false)).toEqual(['docs/echoes.html', 'docs/index.html', 'docs/trop.html']);
  });

  it('refuses to publish a link to a page it leaves out', () => {
    const linking = new Map(sources).set('echoes.md', md('Echoes', 2, false, 'See [Trop](trop).'));
    expect(() => buildDocs(tanakh, linking, [], new Set(), new Map(), true)).toThrow(/trop/);
    expect(() => buildDocs(tanakh, linking, [], new Set(), new Map(), false)).not.toThrow();
  });

  it('refuses to publish draft text', () => {
    const marked = new Map(sources).set('echoes.md', md('Echoes', 2, false, '{{ai_draft}} New.'));
    expect(() => buildDocs(tanakh, marked, [], new Set(), new Map(), true)).toThrow(/echoes/);
  });

  it('lets a preview build show draft text', () => {
    const marked = new Map(sources).set('echoes.md', md('Echoes', 2, false, '{{ai_draft}} New.'));
    expect(() => buildDocs(tanakh, marked, [], new Set(), new Map(), false)).not.toThrow();
  });

  it('lists only the pages it holds on the landing page, in order', () => {
    const index = (live: boolean) =>
      buildDocs(tanakh, sources, [], new Set(), new Map(), live).find(
        (d) => d.file === 'docs/index.html',
      )!.html;
    expect(index(true)).toContain('href="echoes"');
    expect(index(true)).not.toContain('href="trop"');
    const preview = index(false);
    expect(preview.indexOf('href="trop"')).toBeLessThan(preview.indexOf('href="echoes"'));
  });

  it('builds the landing page even when it is a draft in a preview', () => {
    const draftIndex = new Map(sources).set('index.md', md('Docs', 0, true));
    expect(buildDocs(tanakh, draftIndex, [], new Set(), new Map(), true)).toEqual([]);
    expect(files(false)).toContain('docs/index.html');
  });
});

describe('a live build and draft pages', () => {
  it('does not render a draft page, so a mistake in one cannot fail the live build', () => {
    const broken = new Map(sources).set('trop.md', md('Trop', 1, true, '{{value nope}}'));
    expect(() => buildDocs(tanakh, broken, [], new Set(), new Map(), true)).not.toThrow();
    expect(() => buildDocs(tanakh, broken, [], new Set(), new Map(), false)).toThrow(/nope/);
  });
});

describe('the contents', () => {
  const grouped = new Map(sources)
    .set('trop.md', md('Trop', 1, false).replace('draft', 'group: Overlays\ndraft'))
    .set('echoes.md', md('Echoes', 2, false).replace('draft', 'group: Overlays\ndraft'))
    .set('credits.md', md('Credits', 3, false));
  const page = (file: string) =>
    buildDocs(tanakh, grouped, [], new Set(), new Map(), true).find((d) => d.file === file)!.html;

  it('lists every page on every page, the landing page first', () => {
    const html = page('docs/echoes.html');
    for (const href of ['href="./"', 'href="trop"', 'href="echoes"', 'href="credits"'])
      expect(html).toContain(href);
    expect(html.indexOf('href="./"')).toBeLessThan(html.indexOf('href="trop"'));
  });

  it('puts a group of pages under its heading, in order, before the pages after it', () => {
    const html = page('docs/index.html');
    const at = (s: string) => html.indexOf(s);
    expect(at('Overlays')).toBeGreaterThan(-1);
    expect(at('Overlays')).toBeLessThan(at('href="trop"'));
    expect(at('href="trop"')).toBeLessThan(at('href="echoes"'));
    expect(at('href="echoes"')).toBeLessThan(at('href="credits"'));
  });

  it('marks the page being read', () => {
    expect(page('docs/trop.html')).toMatch(/<a href="trop" aria-current="page">/);
    expect(page('docs/index.html')).toMatch(/<a href="\.\/" aria-current="page">/);
  });
});
