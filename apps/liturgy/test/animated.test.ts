import { describe, expect, it } from 'vitest';
import { SIDDUR } from '@torahmap/site';
import { animationLinks } from '../src/animated/animationLinks.ts';
import { ANIMATIONS, animationsShown } from '../src/animated/animations.ts';
import { firstSentences } from '../src/animated/sentences.ts';
import type { ServiceFile } from '../src/animated/service.ts';
import type { Square, Structure } from '../src/data.ts';
import { DAYS } from '../src/days.ts';
import type { SentenceItem } from '../src/layout.ts';
import { sourcesOverlay } from '../src/overlays/sources.ts';

const place = (...verses: string[]) => ({
  verses,
  words: [],
  marked: [],
  cutBefore: false,
  cutAfter: false,
});
const file: ServiceFile = {
  parts: ['Part'],
  lines: [
    { part: 0, section: '', places: [place('Psalms.1.1'), place('Psalms.1.2', 'Psalms.1.3')] },
    { part: 0, section: '', places: [place('Psalms.1.3'), place('Exodus.3.6')] },
  ],
};
const files = { 'shabbat-morning': file };

const stop = (href: string) => {
  const { pathname, searchParams } = new URL(href, 'https://example.org');
  return [pathname, searchParams.get('at')];
};

describe('the links to a day’s animations', () => {
  const stops = (verses: string[], service?: string) =>
    animationLinks('shabbat', verses, files, false, service).map(({ href }) => stop(href));

  it('open at the first stop that holds the verse', () => {
    expect(stops(['Psalms.1.3'])).toEqual([['/siddur/', '1']]);
    expect(stops(['Exodus.3.6'])).toEqual([['/siddur/', '3']]);
  });

  it('take the first listed verse that has a stop', () => {
    expect(stops(['Genesis.1.1', 'Exodus.3.6', 'Psalms.1.3'])).toEqual([['/siddur/', '3']]);
  });

  it('are none for a verse without a stop, another day, or a service not played', () => {
    expect(stops(['Genesis.1.1'])).toEqual([]);
    expect(animationLinks('weekday', ['Psalms.1.3'], files, false)).toEqual([]);
    expect(stops(['Psalms.1.3'], 'friday-night')).toEqual([]);
    expect(stops(['Psalms.1.3'], 'musaf')).toHaveLength(1);
  });

  it('are none until the file is in', () => {
    expect(animationLinks('shabbat', ['Psalms.1.3'], {}, false)).toEqual([]);
  });

  it('are on the live site only once the siddur’s page is', () => {
    expect(animationsShown(true).length > 0).toBe(SIDDUR.live);
    expect(animationsShown(false)).toEqual(ANIMATIONS);
  });
});

describe('the popup under the Sources overlay', () => {
  const item = (service: string, ...refs: string[]) =>
    ({
      id: `${service}.0`,
      service: { slug: service },
      square: {
        id: `${service}.0`,
        piece: 0,
        sources: refs.map((ref) => ({ part: 'psalms', ref, words: [0, 1] })),
      },
    }) as unknown as SentenceItem;
  const popup = (day: 'weekday' | 'shabbat', sentence: SentenceItem) =>
    sourcesOverlay(day).renderSidebarInfo!(sentence, true, undefined, files);

  it('links a sentence the animation plays to its verse there', () => {
    const link = popup('shabbat', item('shacharit', 'Exodus 3:6'))!.querySelector('a')!;
    expect(stop(link.getAttribute('href')!)).toEqual(['/siddur/', '3']);
  });

  it('says nothing of any other', () => {
    expect(popup('shabbat', item('friday-night', 'Exodus 3:6'))).toBeNull();
    expect(popup('shabbat', item('shacharit', 'Genesis 1:1'))).toBeNull();
    expect(popup('shabbat', item('shacharit'))).toBeNull();
    expect(popup('weekday', item('shacharit', 'Exodus 3:6'))).toBeNull();
  });

  it('asks for the animations’ files on their own day alone', () => {
    for (const { slug } of DAYS) {
      const asked = Object.keys(sourcesOverlay(slug).data!);
      expect(asked).toEqual(ANIMATIONS.filter(({ day }) => day === slug).map((a) => a.slug));
    }
  });
});

describe('the sentences an animation links to', () => {
  const square = (id: string, ...refs: string[]): Square => ({
    id,
    piece: 0,
    sources: refs.map((ref) => ({ part: 'psalms', ref, words: [0, 1] })),
  });
  const service = (slug: string, ...squares: Square[]) => ({
    slug,
    name: slug,
    he: '',
    sections: [{ name: '', he: '', prayers: [{ name: '', he: '', squares }] }],
  });
  const day: Structure = {
    day: 'shabbat',
    services: [
      service('friday-night', square('friday-night.0', 'Psalms 1:1')),
      service('shacharit', { id: 'shacharit.0', piece: 0 }, square('shacharit.1', 'Psalms 1:1')),
      service('musaf', square('musaf.0', 'Psalms 1:1', 'I Samuel 2:1')),
    ],
  };

  it('are the first in its services to quote each verse', () => {
    expect([...firstSentences(day, ['shacharit', 'musaf'])]).toEqual([
      ['Psalms.1.1', 'shacharit.1'],
      ['I.Samuel.2.1', 'musaf.0'],
    ]);
  });
});
