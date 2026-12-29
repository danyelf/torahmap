import { describe, expect, it } from 'vitest';
import { baseColor } from '../src/baseColor.ts';
import type { Square, Structure } from '../src/data.ts';
import type { DaySlug } from '../src/days.ts';
import { computeLayout } from '../src/layout.ts';
import { swatches, swatchOverlay } from '../src/overlays/swatchOverlay.ts';

/** The one square of a day, laid out. */
function item(day: DaySlug, extra: Partial<Square> = {}) {
  const prayer = { name: '', he: '', squares: [{ id: 'musaf.0', piece: 0, ...extra }] };
  const section = { name: 'S', he: 'שם', prayers: [prayer] };
  const services = [{ name: 'Musaf', he: 'שם', slug: 'musaf', sections: [section] }];
  return computeLayout({ day, services } as Structure).items[0];
}

describe('a sentence said on only some days', () => {
  const always = item('yom-tov');
  const shabbat = item('yom-tov', { when: 'on Shabbat' });
  const notShabbat = item('yom-tov', { when: 'not on Shabbat' });
  const monday = item('weekday', { when: 'on Monday' });

  it('has a shape for Shabbat, and none otherwise', () => {
    expect(shabbat.shape).toBeDefined();
    expect(always.shape).toBeUndefined();
    expect(notShabbat.shape).toBeUndefined();
    expect(monday.shape).toBeUndefined();
  });

  it('has a color of its own for Shabbat and for not on Shabbat, and no other', () => {
    const colors = [always, shabbat, notShabbat].map((i) => baseColor(i).join());
    expect(new Set(colors).size).toBe(3);
    expect(baseColor(monday)).toEqual(baseColor(always));
  });

  it('gives all of Shabbat’s own map Shabbat’s shape, in the plain color', () => {
    expect(item('shabbat').shape).toBe(shabbat.shape);
    expect(baseColor(item('shabbat'))).toEqual(baseColor(always));
  });

  it('loses its color under an overlay that leaves it uncolored', () => {
    const about = { id: 'x', name: 'X', description: '' };
    const overlay = swatchOverlay(about, swatches(['#ffffff'], ['White']), () => null);
    const { colors } = overlay.pictureFor({ items: [shabbat], data: null } as never);
    expect(colors[0]).toEqual(baseColor(always));
  });
});
