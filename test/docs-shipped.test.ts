// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, expect, it } from 'vitest';
import { linkNamesAView, readLink, type LinkKeys } from '@torahmap/link';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { TALMUD_LINK_KEYS } from '@torahmap/talmud/text.ts';
import { DOCS_TEXTS, PICTURE_EXT } from '@torahmap/docs';
import { picturesDir, readExamples, sourceDir } from '@torahmap/docs/vite-plugin';

const KEYS: Record<string, LinkKeys> = { tanakh: LINK_KEYS, talmud: TALMUD_LINK_KEYS };

describe.each(DOCS_TEXTS)('the $name docs', (text) => {
  const dir = sourceDir(text);
  const examples = readExamples(text);
  const markdown = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.md'))
        .map((f) => readFileSync(resolve(dir, f), 'utf8'))
        .join('\n')
    : '';

  it('names only examples it has', () => {
    const named = [...markdown.matchAll(/\{\{example ([\w-]+)\}\}/g)].map((m) => m[1]);
    expect(named.filter((id) => !examples.some((e) => e.id === id))).toEqual([]);
  });

  it('gives each example one id', () => {
    const ids = examples.map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('has a picture of every example', () => {
    const missing = examples.filter(
      (e) => !existsSync(resolve(picturesDir(text), e.id + PICTURE_EXT)),
    );
    expect(missing.map((e) => e.id)).toEqual([]);
  });

  it('links every example to a view of the map', () => {
    const unread = examples.filter((e) => !linkNamesAView(readLink(e.link, KEYS[text.name])));
    expect(unread.map((e) => e.id)).toEqual([]);
  });
});
