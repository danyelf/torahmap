import { escapeHtml } from '@torahmap/utils';
import { readHeader, renderPage, type Example, type RenderedPage } from './render.ts';

export interface DocsText {
  name: 'tanakh' | 'talmud';
  /** The Markdown's folder, from the repository's root. */
  sourceDir: string;
  /** Where the pages sit in the build. The Worker serves the Talmud's at /docs/ on its own host. */
  buildPath: '/docs/' | '/talmud/docs/';
  /** The map's page, which the examples open. */
  mapPath: '/' | '/talmud/';
  siteName: string;
}

/** The pages' folder in the build, as docs/. */
export const buildFolder = (text: DocsText) => text.buildPath.slice(1);

export const DOCS_TEXTS: readonly DocsText[] = [
  {
    name: 'tanakh',
    sourceDir: 'docs/site/tanakh',
    buildPath: '/docs/',
    mapPath: '/',
    siteName: 'Torah Map',
  },
  {
    name: 'talmud',
    sourceDir: 'docs/site/talmud',
    buildPath: '/talmud/docs/',
    mapPath: '/talmud/',
    siteName: 'Talmud Map',
  },
];

/** A file the build writes, from the build's root, such as `docs/echoes.html`. */
export interface BuiltDoc {
  file: string;
  html: string;
}

export const STYLESHEET = 'docs.css';
export const PICTURES_DIR = 'pictures';
export const PICTURE_EXT = '.jpg';

type Page = RenderedPage & { name: string };

const href = (page: Page) => (page.name === 'index' ? './' : page.name);

/** Every page, the landing page first, then by order; a group's pages sit under its heading. */
function contents(pages: readonly Page[], current: Page): string {
  const link = (page: Page) =>
    `<li><a href="${href(page)}"${page === current ? ' aria-current="page"' : ''}>${escapeHtml(page.title)}</a></li>`;
  const sorted = [...pages].sort(
    (a, b) => Number(b.name === 'index') - Number(a.name === 'index') || a.order - b.order,
  );
  const items: string[] = [];
  const done = new Set<string>();
  for (const page of sorted) {
    if (!page.group) items.push(link(page));
    else if (!done.has(page.group)) {
      done.add(page.group);
      const members = sorted.filter((p) => p.group === page.group).map(link);
      items.push(
        `<li class="docs-group">${escapeHtml(page.group)}<ul>\n${members.join('\n')}\n</ul></li>`,
      );
    }
  }
  return `<nav class="docs-contents"><ul>\n${items.join('\n')}\n</ul></nav>`;
}

// Links within the docs are relative, so the Talmud's work both at /talmud/docs/ and, on its own
// host, at /docs/.
function shell(text: DocsText, page: Page, nav: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(page.title)} · ${escapeHtml(text.siteName)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=David+Libre:wght@700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${STYLESHEET}">
</head>
<body>
<header class="docs-header"><a href="./">${escapeHtml(text.siteName)} docs</a><a href="${text.mapPath}">Open the map</a></header>
<div class="docs-body">
${nav}
<main>
<h1>${escapeHtml(page.title)}</h1>
${page.body}
</main>
</div>
</body>
</html>
`;
}

/**
 * The pages of one text's docs that a build holds. A live build leaves out draft pages, and all of
 * them if the landing page is a draft; it refuses a published page with unreviewed text.
 */
export function buildDocs(
  text: DocsText,
  sources: ReadonlyMap<string, string>,
  examples: readonly Example[],
  pictures: ReadonlySet<string>,
  values: ReadonlyMap<string, string>,
  live: boolean,
): BuiltDoc[] {
  const context = {
    values,
    examples: new Map(examples.map((e) => [e.id, e])),
    pictureUrl: (id: string) => (pictures.has(id) ? `${PICTURES_DIR}/${id}${PICTURE_EXT}` : null),
    mapUrl: (link: string) => `${text.mapPath}?${link}`,
  };
  // A live build never renders a draft, so a slip in one cannot stop the site deploying.
  const pages: Page[] = [...sources]
    .filter(([, markdown]) => !(live && readHeader(markdown).draft))
    .map(([file, markdown]) => ({
      name: file.replace(/\.md$/, ''),
      ...renderPage(markdown, context),
    }));
  if (!pages.some((page) => page.name === 'index')) return [];
  for (const page of pages)
    if (live && page.hasDraftText)
      throw new Error(`${text.sourceDir}/${page.name}.md is published but has {{ai_draft}} text`);
  // A link between pages is a bare page name; a live build may have left its page out.
  const names = new Set(pages.map((page) => page.name));
  for (const page of pages)
    for (const [, name] of page.body.matchAll(/href="([\w-]+)"/g))
      if (!names.has(name))
        throw new Error(`${text.sourceDir}/${page.name}.md links to ${name}, which is not built`);

  const folder = buildFolder(text);
  return pages.map((page) => ({
    file: `${folder}${page.name}.html`,
    html: shell(text, page, contents(pages, page)),
  }));
}
