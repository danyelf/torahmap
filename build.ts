// What a build of the site holds: the live site's, built from main, has the pages whose flag is
// on; every other branch's preview has every page.

import { TEXT_PAGES, type TextPage } from '@torahmap/site';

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
