// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mapsOf, plan, specsOf, suitesFor, textsOf } from '../test-browser.ts';

const suites = (path: string) => suitesFor(path).suites;

describe('mapsOf', () => {
  it('runs the tests on both maps unless --map names one', () => {
    expect(mapsOf(['--all'])).toEqual(['fake', 'real']);
    expect(mapsOf(['--all', '--map=real'])).toEqual(['real']);
  });

  it('refuses a map it does not know, rather than run nothing', () => {
    for (const arg of ['--map', '--map=', '--map=reel']) expect(() => mapsOf([arg])).toThrow();
  });
});

describe('suitesFor', () => {
  it('sends a change to what downloads when to the loading suite alone', () => {
    for (const path of [
      'packages/shell/src/loader.ts',
      'packages/shell/src/viewFiles.ts',
      'packages/shell/src/downloads.ts',
      'packages/shell/src/overlays/prebuild.ts',
      'packages/kit/src/data/files.ts',
      'packages/shell/src/loadNotice.ts',
      'apps/talmud/src/files.ts',
      'test/loading/tanakh.spec.ts',
    ])
      expect(suites(path), path).toEqual(['loading']);
  });

  it('sends a change to the interface to the layout suite alone', () => {
    for (const path of [
      'packages/shell/src/main.ts',
      'packages/engine/src/webgl.ts',
      'apps/tanakh/src/overlays/trope.ts',
      'apps/talmud/src/text.ts',
      'packages/stories/markdown/abraham.md',
      'test/layout/talmud.spec.ts',
      'test/layout/page.ts',
      'index.html',
      'map.html',
      'public/favicon.png',
      'scripts/ieeevis/pack.ts',
    ])
      expect(suites(path), path).toEqual(['layout']);
  });

  it('runs both for the page, its server and dependencies, and what both suites read', () => {
    for (const path of [
      'vite.config.ts',
      'build/contents.ts',
      'pnpm-lock.yaml',
      'pnpm-workspace.yaml',
      'test/browser/page.ts',
      'public/data/talmud/structure.json',
      'packages/shell/src/analytics.ts',
      'apps/talmud/src/data.ts',
      'apps/tanakh/src/verseTexts.ts',
      'apps/tanakh/src/search/data.ts',
    ])
      expect(suites(path), path).toEqual(['layout', 'loading']);
  });

  it('runs neither for unit tests, the Worker, tooling and documents', () => {
    for (const path of [
      'packages/shell/test/frame.test.ts',
      'test/dev-server.test.ts',
      'test/layout/geometry.test.ts',
      'apps/worker/src/index.ts',
      'scripts/suite-lock.ts',
      'docs/plans/2026-10-22-browser-suites-by-change.md',
      'CLAUDE.md',
      '.github/workflows/review-freshness.yml',
      'tsconfig.json',
      'package.json',
      'vitest.config.ts',
      '.prettierrc.json',
    ])
      expect(suites(path), path).toEqual([]);
  });

  it('runs both for a file no rule names', () => {
    expect(suitesFor('somewhere/new.ts')).toEqual({ suites: ['layout', 'loading'], named: false });
  });
});

describe('textsOf', () => {
  it('names the text whose app, data or tests a file is', () => {
    expect(textsOf('apps/euaiact/src/text.ts')).toEqual(['euaiact']);
    expect(textsOf('public/data/euaiact/structure.json')).toEqual(['euaiact']);
    expect(textsOf('test/layout/ieeevis.spec.ts')).toEqual(['ieeevis']);
    expect(textsOf('test/layout/tanakh-analytics.spec.ts')).toEqual(['tanakh']);
    expect(textsOf('test/loading/talmud.spec.ts')).toEqual(['talmud']);
  });

  it('gives the Tanakh the rest of the data, and the stories', () => {
    expect(textsOf('public/data/all-texts.json')).toContain('tanakh');
    expect(textsOf('public/data/search/lexicon.json')).toContain('tanakh');
    expect(textsOf('packages/stories/markdown/tour.md')).toEqual(['tanakh']);
  });

  it("names the siddur too for the Tanakh's app and data, which draw its map", () => {
    for (const path of [
      'apps/tanakh/src/layout.ts',
      'apps/tanakh/src/map.ts',
      'public/data/tanakh-structure.json',
    ])
      expect(textsOf(path), path).toEqual(['tanakh', 'siddur']);
    expect(textsOf('test/layout/tanakh.spec.ts')).toEqual(['tanakh']);
    expect(textsOf('apps/siddur/src/trail.ts')).toEqual(['siddur']);
  });

  it("names the Tanakh too for the Talmud's app and data, which its overlay reads", () => {
    for (const path of ['apps/talmud/src/verses.ts', 'public/data/talmud/verses.json'])
      expect(textsOf(path), path).toEqual(['talmud', 'tanakh']);
  });

  it('names no text for what the texts share', () => {
    for (const path of [
      'packages/shell/src/main.ts',
      'test/layout/check.ts',
      'test/layout/shareCards.spec.ts',
      'index.html',
      'map.html',
    ])
      expect(textsOf(path), path).toEqual([]);
  });
});

describe('plan', () => {
  it('lists each suite with the files that call for it, and leaves out a suite none does', () => {
    expect(plan(['apps/euaiact/src/text.ts', 'docs/x.md'])).toEqual(
      new Map([['layout', { files: ['apps/euaiact/src/text.ts'], texts: new Set(['euaiact']) }]]),
    );
  });

  it("runs only the texts the files are each one's own", () => {
    const runs = plan(['apps/ieeevis/src/text.ts', 'apps/euaiact/src/text.ts']);
    expect(runs.get('layout')!.texts).toEqual(new Set(['ieeevis', 'euaiact']));
  });

  it("runs the siddur's tests for a change to the Tanakh's map", () => {
    const runs = plan(['apps/tanakh/src/layout.ts']);
    expect(runs.get('layout')!.texts).toEqual(new Set(['tanakh', 'siddur']));
  });

  it('runs every text once any file is shared', () => {
    const runs = plan(['apps/talmud/src/text.ts', 'packages/shell/src/main.ts']);
    expect(runs.get('layout')!.texts).toBe('every');
  });
});

describe('specsOf', () => {
  it("takes each text's spec files by their names, and nothing else", () => {
    const files = [
      'tanakh.spec.ts',
      'tanakh-analytics.spec.ts',
      'talmud.spec.ts',
      'shareCards.spec.ts',
      'page.ts',
    ];
    expect(specsOf(new Set(['tanakh']), files)).toEqual([
      'tanakh.spec.ts',
      'tanakh-analytics.spec.ts',
    ]);
    expect(specsOf(new Set(['euaiact']), files)).toEqual([]);
  });
});
