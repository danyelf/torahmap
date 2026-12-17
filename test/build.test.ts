// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEXT_PAGES, type TextPage } from '@torahmap/site';
import { builtPages, isLiveBuild, unpublished } from '../build.ts';

describe('which build is the live site’s', () => {
  it('is a build of main', () => {
    expect(isLiveBuild('build', 'main')).toBe(true);
  });

  it('is not a build of any other branch, nor the dev server', () => {
    expect(isLiveBuild('build', 'some-feature')).toBe(false);
    expect(isLiveBuild('serve', 'main')).toBe(false);
  });
});

const page = (name: string, live: boolean): TextPage => ({
  name,
  path: `/${name}/`,
  dataDir: name,
  live,
  hosts: [],
});
const TANAKH: TextPage = { name: 'tanakh', path: '/', dataDir: null, live: true, hosts: [] };
const NONE_LIVE = [TANAKH, page('talmud', false), page('euaiact', false)];
const TALMUD_LIVE = [TANAKH, page('talmud', true), page('euaiact', false)];
const names = (pages: TextPage[]) => pages.map((p) => p.name);

describe('the live site’s build', () => {
  it('writes the Tanakh’s page alone while no other page is live', () => {
    expect(names(builtPages(true, NONE_LIVE))).toEqual(['tanakh']);
  });

  it('leaves each unpublished page’s data out', () => {
    expect(unpublished(true, NONE_LIVE)).toEqual(
      expect.arrayContaining(['data/talmud', 'data/euaiact']),
    );
  });

  it('publishes a page whose flag is on, and only that page', () => {
    expect(names(builtPages(true, TALMUD_LIVE))).toEqual(['tanakh', 'talmud']);
    expect(unpublished(true, TALMUD_LIVE)).toContain('data/euaiact');
    expect(unpublished(true, TALMUD_LIVE)).not.toContain('data/talmud');
  });

  it('holds no page and no data of an unpublished text', () => {
    const held = builtPages(true);
    for (const page of TEXT_PAGES.filter((p) => !p.live)) {
      expect(held).not.toContain(page);
      expect(unpublished(true)).toContain(`data/${page.dataDir}`);
    }
  });
});

describe('any other branch’s build', () => {
  it('writes every page and publishes all their data', () => {
    expect(names(builtPages(false, TALMUD_LIVE))).toEqual(['tanakh', 'talmud', 'euaiact']);
    expect(unpublished(false, TALMUD_LIVE)).toEqual(['.assetsignore']);
  });
});
