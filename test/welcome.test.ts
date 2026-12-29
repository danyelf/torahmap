// Each question on the welcome page opens a view its map can show.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { linkKind, readLink } from '@torahmap/link';
import { overlayName } from '@torahmap/overlay-catalog';
import { hostedUrl, LITURGY, SIDDUR, TALMUD, TANAKH } from '@torahmap/site';
import { STRUCTURE_FILE } from '@torahmap/talmud/data.ts';
import { DAY_KEY, dayFrom } from '@torahmap/liturgy/days.ts';
import { liturgyText } from '@torahmap/liturgy/text.ts';
import { talmudText } from '@torahmap/talmud/text.ts';
import { tanakhText } from '@torahmap/tanakh/text.ts';
import { welcomeHtml } from '@torahmap/welcome/page.ts';
import { GENESIS_VIEWS, SECTIONS } from '@torahmap/welcome/questions.ts';
import { talmudFixture } from '../apps/talmud/test/helpers/talmudFixture.ts';

const talmud = talmudText.open(new Map<string, unknown>([[STRUCTURE_FILE, talmudFixture]]));
const MAPS = {
  [TANAKH.name]: { link: tanakhText.link, has: (id: string) => overlayName(id) !== undefined },
  [TALMUD.name]: {
    link: talmudText.link,
    has: (id: string) => talmud.overlays.some((overlay) => overlay.id === id),
  },
  [LITURGY.name]: { link: liturgyText('yom-kippur').link, has: () => false },
};
const mapOf = (name: string) => MAPS[name as keyof typeof MAPS];
const questions = SECTIONS.flatMap((s) => s.questions);

describe('a question on the welcome page', () => {
  // The siddur opens at its beginning.
  it.each(questions.filter((q) => q.page !== SIDDUR))('$id opens a view of its map', (q) => {
    const map = mapOf(q.page.name);
    const link = readLink(q.query, map.link);
    expect(linkKind(link)).toBe('view');
    if (link.overlay) expect(map.has(link.overlay)).toBe(true);
  });

  it('names no place, so its map opens whole', () => {
    for (const { query } of questions)
      for (const key of ['zoom', 'x', 'y']) expect(new URLSearchParams(query).has(key)).toBe(false);
  });

  it('names a day the liturgy map has', () => {
    for (const { query } of questions.filter((q) => q.page === LITURGY))
      expect(dayFrom(query)).toBe(new URLSearchParams(query).get(DAY_KEY));
  });

  it('names rabbis the Talmud’s data has', () => {
    const file = `../public/data/${TALMUD.dataDir}/dating.json`;
    const data = readFileSync(new URL(file, import.meta.url), 'utf8');
    const picked = questions.flatMap(
      (q) => new URLSearchParams(q.query).get('rabbis')?.split(',') ?? [],
    );
    expect(picked).toHaveLength(2);
    for (const id of picked) expect(data).toContain(`"id":"${id}"`);
  });

  it('is told apart from the others by its id', () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
  });
});

describe('the welcome page', () => {
  const links = (live: boolean) => {
    const template = document.createElement('template');
    template.innerHTML = welcomeHtml(live, [31, 25, 24, 26, 32]);
    return [...template.content.querySelectorAll('a[data-question]')].map((a) =>
      a.getAttribute('href'),
    );
  };

  it('links each question to its map, on its own host in a live build', () => {
    expect(links(true)).toEqual(questions.map((q) => hostedUrl(q.page, q.query, true)));
    expect(links(false)).toEqual(questions.map((q) => hostedUrl(q.page, q.query, false)));
  });

  it('shows Genesis in views the Tanakh’s map has', () => {
    for (const { query } of GENESIS_VIEWS) {
      const { overlay } = readLink(query, tanakhText.link);
      if (overlay) expect(overlayName(overlay)).toBeDefined();
    }
  });
});
