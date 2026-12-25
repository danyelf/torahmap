// @vitest-environment node
// wrangler.jsonc cannot import the list of pages, so this checks it names every page's hosts and
// paths, and nothing else.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'jsonc-parser';
import { describe, expect, it } from 'vitest';
import { folderOf, PAGES_BESIDE_TANAKH, TANAKH_PATH, TEXT_PAGES } from '@torahmap/site';
import { IEEEVIS_TEXTS_PATH } from '../apps/worker/src/ieeevisTexts.ts';

interface WranglerConfig {
  routes: { pattern: string; custom_domain?: boolean }[];
  assets: { run_worker_first: string[] };
}

const config = parse(
  readFileSync(join(import.meta.dirname, '../wrangler.jsonc'), 'utf8'),
) as WranglerConfig;

const sorted = (values: string[]) => [...values].sort();

describe('wrangler.jsonc', () => {
  it('routes every page’s hosts to the Worker as custom domains, and no other', () => {
    expect(config.routes.every((route) => route.custom_domain)).toBe(true);
    expect(sorted(config.routes.map((route) => route.pattern))).toEqual(
      sorted(TEXT_PAGES.flatMap((page) => page.hosts)),
    );
  });

  it('sends the root, the papers’ text, the docs and every other page’s paths to the Worker first', () => {
    const folders = [...PAGES_BESIDE_TANAKH.map(folderOf), '/docs'];
    expect(sorted(config.assets.run_worker_first)).toEqual(
      sorted([TANAKH_PATH, IEEEVIS_TEXTS_PATH, ...folders.flatMap((f) => [f, `${f}/*`])]),
    );
  });
});
