// Each text's page is the one map.html, filled from its own copy.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAP_BACKGROUND } from '@torahmap/engine';
import { colorToCss } from '@torahmap/utils';
import { fillPage } from '../packages/kit/src/contracts/page.ts';
import { ownBody } from '../build/contents.ts';
import { PAGES, pageAt } from '../pages.ts';
import { tanakhText } from '@torahmap/tanakh/text.ts';
import { talmudText } from '@torahmap/talmud/text.ts';
import { euaiactText } from '@torahmap/euaiact/text.ts';

const ROOT = join(__dirname, '..');
const TEMPLATE = readFileSync(join(ROOT, 'map.html'), 'utf8');

describe('pageAt', () => {
  const [tanakh, talmud, euaiact, , liturgy, siddur] = PAGES;

  it('gives each address its own text’s page, query or not', () => {
    for (const path of ['/tanakh/', '/tanakh/index.html', '/tanakh/?verse=Genesis.1.1'])
      expect(pageAt(path)).toBe(tanakh);
    for (const path of ['/talmud/', '/talmud/index.html', '/talmud/?at=Berakhot.2a.1'])
      expect(pageAt(path)).toBe(talmud);
    for (const path of ['/euaiact/', '/euaiact/index.html', '/euaiact/?at=6(2)'])
      expect(pageAt(path)).toBe(euaiact);
    for (const path of ['/liturgy/', '/liturgy/?day=shabbat']) expect(pageAt(path)).toBe(liturgy);
    for (const path of ['/siddur/', '/siddur/index.html', '/siddur/?at=12'])
      expect(pageAt(path)).toBe(siddur);
  });

  it('gives the site’s root, and any other address, no text’s page', () => {
    for (const path of ['/', '/index.html', '/nowhere/']) expect(pageAt(path)).toBeUndefined();
  });

  it('gives each text the copy its site shows', () => {
    expect(tanakh.copy).toBe(tanakhText.site.page);
    expect(talmud.copy).toBe(talmudText.site.page);
    expect(euaiact.copy).toBe(euaiactText.site.page);
  });
});

describe('fillPage', () => {
  const html = '<canvas></canvas>\n<!-- app -->\n<nav></nav>\n<!-- /app -->\n<button></button>\n';
  const [{ copy, entry }] = PAGES;

  it('keeps the app’s markup, without its marks, for a page with none of its own', () => {
    expect(fillPage(html, copy, entry)).toBe('<canvas></canvas>\n<nav></nav>\n<button></button>\n');
  });

  it('puts a page’s own markup in place of the app’s, its placeholders filled', () => {
    expect(fillPage(html, copy, entry, '<h1>%SITE_NAME%</h1>\n')).toBe(
      `<canvas></canvas>\n<h1>${copy.name}</h1>\n<button></button>\n`,
    );
  });
});

describe.each(PAGES)('the page at $path', (text) => {
  const { copy, entry } = text;
  const own = ownBody(text);
  const page = fillPage(TEMPLATE, copy, entry, own);
  // A template's content is inert, so nothing in the page loads.
  const template = document.createElement('template');
  template.innerHTML = page;
  const doc = template.content;
  const meta = (name: string) =>
    doc.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute('content');

  it('leaves no placeholder unfilled', () => {
    expect(page).not.toMatch(/%[A-Z_]+%/);
  });

  it('has the map’s background behind it', () => {
    expect(page).toContain(
      `<body data-mode="story" style="background: ${colorToCss(MAP_BACKGROUND)}">`,
    );
  });

  it('is titled with its site’s name, and runs its own text', () => {
    expect(doc.querySelector('title')?.textContent).toBe(copy.name);
    expect(doc.querySelector('#no-webgl h1')?.textContent).toBe(copy.name);
    expect(doc.querySelector('script[type="module"]')?.getAttribute('src')).toBe(entry);
  });

  it('describes itself in its own words', () => {
    expect(meta('description')).toBe(copy.tagline);
    expect(meta('og:url')).toBe(copy.url);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(copy.url);
    expect(doc.querySelector('noscript')?.textContent).toContain(copy.noScript);
    expect(doc.querySelector('#no-webgl')?.textContent).toContain(copy.noWebGl);
    expect(doc.querySelector('#no-webgl a')?.getAttribute('href')).toBe(copy.textUrl);
  });

  it('names where its text is read', () => {
    expect(doc.querySelector('#no-webgl a')?.textContent).toBe(copy.textSource);
  });

  it('has a canvas and zoom buttons', () => {
    expect(doc.querySelector('#canvas')).not.toBeNull();
    expect(doc.querySelectorAll('#zoom-controls button')).toHaveLength(2);
  });

  it.runIf(own !== undefined)('has its own markup in place of the app’s', () => {
    expect(doc.querySelector('#menu-toggle, #menu, #panel, #map-legend, #popup')).toBeNull();
  });

  it.runIf(own === undefined)('names where its text is read in the popup’s link', () => {
    expect(doc.querySelector('#popup .sefaria-link')?.textContent?.trim()).toBe(
      `View on ${copy.textSource}`,
    );
  });

  it('shows its own icon in the tab, or else the Torahmap’s', () => {
    expect(doc.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe(
      copy.icon ?? '/favicon.png',
    );
  });

  it('promises a large preview only with a picture to show', () => {
    expect(meta('og:image') ?? null).toBe(copy.image?.url ?? null);
    expect(meta('twitter:card')).toBe(copy.image ? 'summary_large_image' : 'summary');
  });
});
