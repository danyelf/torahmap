import { Marked, type Token, type Tokens, type TokenizerExtension } from 'marked';
import { escapeHtml, parseFrontmatter, stripFrontmatter } from '@torahmap/utils';

export interface PageHeader {
  title: string;
  order: number;
  draft: boolean;
  /** The heading the contents list the page under; none for a page that stands alone. */
  group: string;
}

/** A state of the map, shown as a picture with a link that opens it. */
export interface Example {
  id: string;
  /** The map's query string, without its `?`. */
  link: string;
  caption: string;
  size: 'desktop' | 'phone';
  /** The part of the screen to keep, in CSS pixels, for a close-up. It is drawn at twice the density. */
  clip?: { x: number; y: number; width: number; height: number };
}

export interface RenderContext {
  examples: ReadonlyMap<string, Example>;
  /** Null while the example's picture has not been drawn. */
  pictureUrl(id: string): string | null;
  mapUrl(link: string): string;
  /** Numbers from the code, by the name `{{value <name>}}` gives. */
  values: ReadonlyMap<string, string>;
}

export interface RenderedPage extends PageHeader {
  body: string;
  /** Some block still starts with `{{ai_draft}}`: text Danyel has not reviewed. */
  hasDraftText: boolean;
}

const DRAFT_MARK = /^\{\{ai_draft\}\}\s*/;

type Block = Token & { aiDraft?: boolean };
interface ExampleToken extends Tokens.Generic {
  type: 'example';
  id: string;
  aiDraft: boolean;
}

/** Takes the mark off the first text a block holds; true if it was there. */
function unmark(tokens: Token[] | undefined): boolean {
  const first = tokens?.[0];
  if (!first) return false;
  if (first.type === 'text' && DRAFT_MARK.test(first.text)) {
    first.text = first.text.replace(DRAFT_MARK, '');
    first.raw = first.raw.replace(DRAFT_MARK, '');
    unmark('tokens' in first ? first.tokens : undefined);
    return true;
  }
  return 'tokens' in first ? unmark(first.tokens) : false;
}

const exampleBlock: TokenizerExtension = {
  name: 'example',
  level: 'block',
  tokenizer(src) {
    const match = /^(\{\{ai_draft\}\}\s*)?\{\{example ([\w-]+)\}\}(?:\n+|$)/.exec(src);
    if (!match) return undefined;
    return { type: 'example', raw: match[0], id: match[2], aiDraft: Boolean(match[1]) };
  },
};

const valueInline: TokenizerExtension = {
  name: 'value',
  level: 'inline',
  start: (src) => src.indexOf('{{value '),
  tokenizer(src) {
    const match = /^\{\{value ([\w.-]+)\}\}/.exec(src);
    return match ? { type: 'value', raw: match[0], name: match[1] } : undefined;
  },
};

export function readHeader(markdown: string): PageHeader {
  const header = parseFrontmatter(markdown);
  const order = Number(header.order);
  return {
    title: header.title ?? '',
    order: Number.isFinite(order) ? order : 0,
    draft: header.draft === 'true',
    group: header.group ?? '',
  };
}

export function renderPage(markdown: string, context: RenderContext): RenderedPage {
  let hasDraftText = false;
  const draftClass = (token: Block) => (token.aiDraft ? ' class="ai-draft"' : '');

  const marked = new Marked({
    extensions: [
      {
        ...valueInline,
        renderer(token) {
          const value = context.values.get(token.name as string);
          if (value === undefined) throw new Error(`No value named ${token.name}`);
          return escapeHtml(value);
        },
      },
      {
        ...exampleBlock,
        renderer(token) {
          const { id, aiDraft } = token as ExampleToken;
          const example = context.examples.get(id);
          if (!example) throw new Error(`No example named ${id}`);
          const picture = context.pictureUrl(id);
          const caption = escapeHtml(example.caption);
          return `<figure class="example${aiDraft ? ' ai-draft' : ''}">
  ${picture ? `<a href="${escapeHtml(picture)}"><img src="${escapeHtml(picture)}" alt="${caption}" loading="lazy"${example.clip ? ` style="max-width: ${example.clip.width}px"` : ''}></a>` : `<p class="missing-picture">No picture yet: ${escapeHtml(id)}</p>`}
  <figcaption>${caption} <a href="${escapeHtml(context.mapUrl(example.link))}">Open in the map</a></figcaption>
</figure>\n`;
        },
      },
    ],
    walkTokens(token) {
      const t = token as Block;
      if (t.type === 'example' && (t as ExampleToken).aiDraft) hasDraftText = true;
      if (
        (t.type === 'paragraph' || t.type === 'heading' || t.type === 'list_item') &&
        !t.aiDraft
      ) {
        if (unmark(t.tokens)) {
          t.aiDraft = true;
          hasDraftText = true;
        }
      }
    },
    renderer: {
      paragraph(token) {
        return `<p${draftClass(token)}>${this.parser.parseInline(token.tokens)}</p>\n`;
      },
      heading(token) {
        return `<h${token.depth}${draftClass(token)}>${this.parser.parseInline(token.tokens)}</h${token.depth}>\n`;
      },
      listitem(token) {
        return `<li${draftClass(token)}>${this.parser.parse(token.tokens)}</li>\n`;
      },
    },
  });

  const body = marked.parse(stripFrontmatter(markdown), { async: false });
  // An example or a draft mark that does not start its block is read as plain text.
  const left = /\{\{(example|ai_draft)\b[^}]*\}\}/.exec(body);
  if (left) throw new Error(`${left[0]} must start a block of its own, after a blank line`);
  return { ...readHeader(markdown), body, hasDraftText };
}
