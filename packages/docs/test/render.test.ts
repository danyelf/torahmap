import { describe, expect, it } from 'vitest';
import { renderPage, type Example, type RenderContext } from '../src/render.ts';

const gen1: Example = { id: 'gen1', link: 'o=echoes', caption: 'Genesis 1', size: 'desktop' };

function context(pictures: boolean = true): RenderContext {
  return {
    examples: new Map([[gen1.id, gen1]]),
    pictureUrl: (id) => (pictures ? `pictures/${id}.webp` : null),
    mapUrl: (link) => `/?${link}`,
    values: new Map([['echoes.minWords', '5']]),
  };
}

const page = (body: string, header = 'title: Echoes\norder: 5\ndraft: true') =>
  `---\n${header}\n---\n\n${body}\n`;

describe('renderPage', () => {
  it('reads the header', () => {
    const { title, order, draft } = renderPage(page('Text.'), context());
    expect({ title, order, draft }).toEqual({ title: 'Echoes', order: 5, draft: true });
  });

  it('tints a block marked as draft text', () => {
    const rendered = renderPage(page('{{ai_draft}} Some text.'), context());
    expect(rendered.body).toContain('<p class="ai-draft">');
    expect(rendered.body).not.toContain('{{ai_draft}}');
    expect(rendered.hasDraftText).toBe(true);
  });

  it('tints a list item and leaves its neighbours alone', () => {
    const { body } = renderPage(page('- {{ai_draft}} one\n- two'), context());
    expect(body.match(/<li class="ai-draft">/g)).toHaveLength(1);
    expect(body).toContain('<li>two');
  });

  it('tints a heading', () => {
    const { body, hasDraftText } = renderPage(page('## {{ai_draft}} Method'), context());
    expect(body).toMatch(/<h2[^>]*class="ai-draft"/);
    expect(hasDraftText).toBe(true);
  });

  it('has no draft text when nothing is marked', () => {
    expect(renderPage(page('Reviewed text.'), context()).hasDraftText).toBe(false);
  });

  it('places an example', () => {
    const { body } = renderPage(page('{{example gen1}}'), context());
    expect(body).toContain('src="pictures/gen1.webp"');
    expect(body).toContain('Genesis 1');
    expect(body).toContain('href="/?o=echoes"');
  });

  it('opens the picture at full size when it is clicked', () => {
    const { body } = renderPage(page('{{example gen1}}'), context());
    expect(body).toMatch(/<a href="pictures\/gen1\.webp"[^>]*>\s*<img/);
  });

  it('draws a close-up no wider than the part of the screen it shows', () => {
    const closeUp = { ...gen1, clip: { x: 0, y: 60, width: 380, height: 520 } };
    const { body } = renderPage(page('{{example gen1}}'), {
      ...context(),
      examples: new Map([[gen1.id, closeUp]]),
    });
    expect(body).toMatch(/<img[^>]*style="max-width: 380px"/);
    expect(renderPage(page('{{example gen1}}'), context()).body).not.toContain('max-width');
  });

  it('says when an example has no picture', () => {
    const { body } = renderPage(page('{{example gen1}}'), context(false));
    expect(body).not.toContain('<img');
    expect(body).toContain('href="/?o=echoes"');
  });

  it('tints an example marked as draft text', () => {
    const { body, hasDraftText } = renderPage(page('{{ai_draft}} {{example gen1}}'), context());
    expect(body).toMatch(/<figure class="example ai-draft"/);
    expect(hasDraftText).toBe(true);
  });

  it('refuses an unknown example', () => {
    expect(() => renderPage(page('{{example nope}}'), context())).toThrow(/nope/);
  });
});

describe('numbers from the code', () => {
  it('prints a value by name', () => {
    const { body } = renderPage(page('At least {{value echoes.minWords}} words.'), context());
    expect(body).toContain('At least 5 words.');
  });

  it('refuses an unknown value', () => {
    expect(() => renderPage(page('{{value nope}}'), context())).toThrow(/nope/);
  });
});

describe('placeholders it cannot place', () => {
  it('refuses an example inside a paragraph', () => {
    expect(() => renderPage(page('Some text.\n{{example gen1}}'), context())).toThrow(/example/);
  });

  it('refuses a draft mark that does not start its block', () => {
    expect(() => renderPage(page('Some {{ai_draft}} text.'), context())).toThrow(/ai_draft/);
  });
});
