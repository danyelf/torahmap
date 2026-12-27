import { describe, it, expect } from 'vitest';
import {
  RESERVED_KEYS,
  readLink,
  writeLink,
  type UrlParamKind,
  type UrlParamSpec,
} from '@torahmap/link';
import {
  overlayName,
  overlayParamSpecs,
  LINK_KEYS,
  pictureFile,
  SEARCH_KEYS,
  REFERENCES,
  OVERLAYS,
  type OverlayEntry,
} from '@torahmap/overlay-catalog';

const ALL: readonly OverlayEntry[] = OVERLAYS;

const pictureOf = (query: string) => pictureFile(readLink(query, LINK_KEYS));

describe('the picture a link previews as', () => {
  it('is the overlay’s at its settings, wherever the map is and whatever is pinned', () => {
    const file = pictureOf('?overlay=trop&trop=etnachta&tab=poetic');
    expect(file).toBe('/link-pictures/trop-trop-etnachta-tab-poetic.png');
    expect(pictureOf('?overlay=trop&trop=etnachta&tab=poetic&verse=Psalms.1.1&zoom=2')).toBe(file);
  });

  it('is the same whether a link says a default or leaves it out', () => {
    expect(pictureOf('?overlay=echoes&words=5')).toBe(pictureOf('?overlay=echoes'));
    expect(pictureOf('?overlay=echoes&words=6')).not.toBe(pictureOf('?overlay=echoes'));
  });

  it('stays inside its folder', () => {
    expect(pictureOf('?overlay=haftarah&reading=../../x')).toMatch(
      /^\/link-pictures\/[a-z0-9-]+\.png$/,
    );
  });

  it.each(['', '?verse=Genesis.1.1', '?overlay=nope', '?overlay=echoes&search=אור', '?story=tour'])(
    'is none for "%s"',
    (query) => expect(pictureOf(query)).toBeNull(),
  );
});

describe('the overlay catalog', () => {
  it('names each overlay by id', () => {
    expect(overlayName('references')).toBe('References');
    expect(overlayName('nope')).toBeUndefined();
  });

  it('gives each overlay its link keys', () => {
    expect(overlayParamSpecs('references')).toBe(REFERENCES.urlParams);
    expect(overlayParamSpecs('nope')).toBeUndefined();
  });

  it.each(ALL)('$id claims distinct keys, none belonging to the link or the search', (entry) => {
    const keys = (entry.urlParams ?? []).map((spec) => spec.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      expect(SEARCH_KEYS.has(key) || RESERVED_KEYS.has(key) || key === LINK_KEYS.square).toBe(
        false,
      );
    }
  });
});

const SAMPLE: Record<UrlParamKind, string> = {
  token: 'sample',
  category: 'Talmud/Mishnah',
  text: 'in the beginning',
  names: 'BR>CJT/',
};

const sampleValue = (spec: UrlParamSpec): string => spec.allowed?.at(-1) ?? SAMPLE[spec.kind];

describe('each overlay’s settings survive a link', () => {
  it.each(ALL.filter((entry) => entry.urlParams))('$id', (entry) => {
    const settings = Object.fromEntries(
      (entry.urlParams ?? []).map((spec) => [spec.key, sampleValue(spec)]),
    );
    const link = writeLink({ overlay: entry.id, overlayParams: settings }, LINK_KEYS);
    expect(readLink(link, LINK_KEYS).overlayParams).toEqual(settings);
  });
});
