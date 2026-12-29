// Rewrites the Tanakh's built page's <title> and its description and og:
// tags, as text, to name one link.

import { escapeHtml } from '@torahmap/utils';

export interface PageTags {
  title: string;
  description: string;
  url: string;
  /** The picture's address and what it shows, when it is not the page's own. */
  image?: { url: string; alt: string };
}

// A function replacer, not a template string: a link's title can carry a
// search term with "$&" or "$1" in it, which `String.replace` would read as
// a backreference in a string replacement.
function replaceMetaContent(html: string, attr: string, name: string, content: string): string {
  const pattern = new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")[^"]*("\\s*/?>)`);
  return html.replace(pattern, (_, before, after) => `${before}${escapeHtml(content)}${after}`);
}

/** The page with its title, description and og: tags naming one link. */
export function rewritePage(html: string, tags: PageTags): string {
  let page = html.replace(
    /<title>[\s\S]*?<\/title>/,
    () => `<title>${escapeHtml(tags.title)}</title>`,
  );
  page = replaceMetaContent(page, 'name', 'description', tags.description);
  page = replaceMetaContent(page, 'property', 'og:title', tags.title);
  page = replaceMetaContent(page, 'property', 'og:description', tags.description);
  page = replaceMetaContent(page, 'property', 'og:url', tags.url);
  if (tags.image) {
    page = replaceMetaContent(page, 'property', 'og:image', tags.image.url);
    page = replaceMetaContent(page, 'property', 'og:image:alt', tags.image.alt);
  }
  return page;
}
