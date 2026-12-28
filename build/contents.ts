// What a build of the site holds: the live site's, built from main, has the pages whose flag is
// on; every other branch's preview has every page.

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TEXT_PAGES, type TextPage } from '@torahmap/site';
import type { Page } from '../pages.ts';

export function isLiveBuild(command: 'build' | 'serve', branch: string): boolean {
  return command === 'build' && branch === 'main';
}

export function builtPages(live: boolean, pages: readonly TextPage[] = TEXT_PAGES): TextPage[] {
  return pages.filter((p) => !live || p.live);
}

/** What Cloudflare does not publish of the build: its own list, and the data of pages it lacks. */
export function unpublished(live: boolean, pages: readonly TextPage[] = TEXT_PAGES): string[] {
  const absent = live ? pages.filter((p) => !p.live && p.dataDir !== null) : [];
  return ['.assetsignore', ...absent.map((p) => `data/${p.dataDir}`)];
}

/** A page's own markup, from its body file, if it has one. */
export function ownBody(page: Page): string | undefined {
  const file = resolve(import.meta.dirname, '..', page.body);
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
}
