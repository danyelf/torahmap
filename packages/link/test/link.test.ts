import { describe, it, expect } from 'vitest';
import {
  readLink,
  writeLink,
  linkNamesAView,
  linkKind,
  validateOverlayParams,
  type LinkKeys,
  type UrlState,
  type UrlParamSpec,
} from '../src/index.ts';
import { verseId, verseIdOfRef, parseVerseId, passageRef, verseRef } from '../src/tanakh.ts';
import { keys, lookup } from './sampleOverlays.ts';

describe('readLink', () => {
  it('parses empty query to minimal state', () => {
    const state = readLink('', keys);
    expect(state).toEqual({
      overlayParams: {},
    });
  });

  it('parses a camera-only query with no overlay', () => {
    const state = readLink('?zoom=4&x=100&y=200', keys);

    expect(state.zoom).toBe(4);
    expect(state.overlay).toBeUndefined();
  });

  it('parses overlay parameter', () => {
    const state = readLink('?overlay=references', keys);
    expect(state.overlay).toBe('references');
  });

  it('parses verse parameter', () => {
    const state = readLink('?verse=Genesis.1.1', keys);
    expect(state.square).toBe('Genesis.1.1');
  });

  it('parses zoom parameter within valid range', () => {
    const state = readLink('?zoom=2.5', keys);
    expect(state.zoom).toBe(2.5);
  });

  it('rejects zoom below minimum (0.1)', () => {
    const state = readLink('?zoom=0.05', keys);
    expect(state.zoom).toBeUndefined();
  });

  it('rejects zoom above maximum (10)', () => {
    const state = readLink('?zoom=15', keys);
    expect(state.zoom).toBeUndefined();
  });

  it('accepts zoom at boundary (0.1)', () => {
    const state = readLink('?zoom=0.1', keys);
    expect(state.zoom).toBe(0.1);
  });

  it('accepts zoom at boundary (10)', () => {
    const state = readLink('?zoom=10', keys);
    expect(state.zoom).toBe(10);
  });

  it('rejects non-numeric zoom', () => {
    const state = readLink('?zoom=abc', keys);
    expect(state.zoom).toBeUndefined();
  });

  it("keeps a zoom within the text's own range, and only that", () => {
    const wide: LinkKeys = { ...keys, zoom: { min: 0.01, max: 4, start: 0.5 } };
    expect(readLink('?zoom=0.05', wide).zoom).toBe(0.05);
    expect(readLink('?zoom=5', wide).zoom).toBeUndefined();
    expect(writeLink({ overlayParams: {}, zoom: 0.5 }, wide)).toBe('');
    expect(writeLink({ overlayParams: {}, zoom: 1 }, wide)).toBe('?zoom=1');
  });

  it('parses x and y pan positions', () => {
    const state = readLink('?x=100.5&y=-50.25', keys);
    expect(state.x).toBe(100.5);
    expect(state.y).toBe(-50.25);
  });

  it('rejects non-numeric x and y', () => {
    const state = readLink('?x=abc&y=def', keys);
    expect(state.x).toBeUndefined();
    expect(state.y).toBeUndefined();
  });

  it('parses trop overlay parameter', () => {
    const state = readLink('?overlay=trop&trop=etnachta', keys);
    expect(state.overlay).toBe('trop');
    expect(state.overlayParams.trop).toBe('etnachta');
  });

  it('parses category overlay parameter', () => {
    const state = readLink('?overlay=references&category=Midrash', keys);
    expect(state.overlay).toBe('references');
    expect(state.overlayParams.category).toBe('Midrash');
  });

  it('parses search query parameter', () => {
    const state = readLink('?search=בראשית', keys);
    expect(state.overlay).toBeUndefined();
    expect(state.searchParams?.search).toBe('בראשית');
  });

  it('parses search query with special characters', () => {
    const state = readLink('?search=%D7%91%D7%A8%D7%90%D7%A9%D7%99%D7%AA', keys);
    expect(state.searchParams?.search).toBe('בראשית');
  });

  it('parses search query with spaces', () => {
    const state = readLink('?search=In%20the%20beginning', keys);
    expect(state.searchParams?.search).toBe('In the beginning');
  });

  it('parses complete state with all parameters', () => {
    const state = readLink('?overlay=references&verse=Exodus.20.1&zoom=3&category=Talmud', keys);
    expect(state).toEqual({
      overlay: 'references',
      square: 'Exodus.20.1',
      zoom: 3,
      overlayParams: {
        category: 'Talmud',
      },
    });
  });

  it('handles malformed query with missing values', () => {
    const state = readLink('?overlay=&verse=&zoom=', keys);
    // Empty strings should be ignored
    expect(state.overlay).toBeUndefined();
    expect(state.square).toBeUndefined();
    expect(state.zoom).toBeUndefined();
  });

  it('ignores unknown parameters', () => {
    const state = readLink('?overlay=trop&unknown=value&another=param', keys);
    expect(state.overlay).toBe('trop');
    expect((state as any).unknown).toBeUndefined();
  });

  it('handles negative zoom (invalid)', () => {
    const state = readLink('?zoom=-1', keys);
    expect(state.zoom).toBeUndefined();
  });

  it('handles zero zoom (invalid)', () => {
    const state = readLink('?zoom=0', keys);
    expect(state.zoom).toBeUndefined();
  });

  it('handles negative pan positions', () => {
    const state = readLink('?x=-100&y=-200', keys);
    expect(state.x).toBe(-100);
    expect(state.y).toBe(-200);
  });

  it('handles verse with dots in book name', () => {
    const state = readLink('?verse=I.Samuel.1.1', keys);
    expect(state.square).toBe('I.Samuel.1.1');
  });
});

describe('a tracking-only link opens the same as a bare address', () => {
  it('a bare address names no view', () => {
    expect(linkNamesAView(readLink('', keys))).toBe(false);
  });

  it('utm_source and fbclid, the parameters chat apps and Facebook add to a shared link, name no view either', () => {
    expect(linkNamesAView(readLink('?utm_source=x&fbclid=abc', keys))).toBe(false);
  });

  it('a real view field names a view', () => {
    expect(linkNamesAView(readLink('?verse=Genesis.1.1', keys))).toBe(true);
  });

  it('an explicit default zoom still names a view', () => {
    expect(linkNamesAView(readLink('?zoom=1', keys))).toBe(true);
  });
});

describe('linkKind', () => {
  it('a story, or a stop alone, is a stop', () => {
    expect(linkKind(readLink('?story=tour&stop=intro', keys))).toBe('stop');
    expect(linkKind(readLink('?story=tour', keys))).toBe('stop');
    expect(linkKind(readLink('?stop=intro', keys))).toBe('stop');
  });

  it('any other named field is a view', () => {
    expect(linkKind(readLink('?verse=Genesis.1.1', keys))).toBe('view');
    expect(linkKind(readLink('?zoom=2', keys))).toBe('view');
  });

  it('a bare or tracking-only link is nothing', () => {
    expect(linkKind(readLink('', keys))).toBe('nothing');
    expect(linkKind(readLink('?utm_source=x&fbclid=abc', keys))).toBe('nothing');
  });
});

describe('writeLink', () => {
  it('builds empty query for minimal state', () => {
    const state: UrlState = {
      overlayParams: {},
    };
    expect(writeLink(state, keys)).toBe('');
  });

  it('builds query with overlay', () => {
    const state: UrlState = {
      overlay: 'references',
      overlayParams: {},
    };
    expect(writeLink(state, keys)).toBe('?overlay=references');
  });

  it('builds query with verse', () => {
    const state: UrlState = {
      square: 'Genesis.1.1',
      overlayParams: {},
    };
    expect(writeLink(state, keys)).toBe('?verse=Genesis.1.1');
  });

  it('omits default zoom (1.0)', () => {
    const state: UrlState = {
      zoom: 1.0,
      overlayParams: {},
    };
    expect(writeLink(state, keys)).toBe('');
  });

  it('includes non-default zoom', () => {
    const state: UrlState = {
      zoom: 2.5,
      overlayParams: {},
    };
    expect(writeLink(state, keys)).toBe('?zoom=2.5');
  });

  it('rounds zoom to 2 decimal places and strips trailing zeros', () => {
    const state: UrlState = {
      zoom: 1.234567,
      overlayParams: {},
    };
    expect(writeLink(state, keys)).toBe('?zoom=1.23');

    state.zoom = 2.0;
    expect(writeLink(state, keys)).toBe('?zoom=2');

    state.zoom = 2.1;
    expect(writeLink(state, keys)).toBe('?zoom=2.1');
  });

  it('includes pan positions when no verse is specified', () => {
    const state: UrlState = {
      x: 100.5,
      y: -50.25,
      overlayParams: {},
    };
    const query = writeLink(state, keys);
    expect(query).toContain('x=100.5');
    expect(query).toContain('y=-50.3'); // Rounded to 1 decimal
  });

  it('rounds pan positions to 1 decimal place and strips trailing zeros', () => {
    const state: UrlState = {
      x: 100.0,
      y: 50.567,
      overlayParams: {},
    };
    const query = writeLink(state, keys);
    expect(query).toContain('x=100');
    expect(query).toContain('y=50.6');
  });

  it('omits pan when verse is specified', () => {
    const state: UrlState = {
      square: 'Genesis.1.1',
      x: 100,
      y: 200,
      overlayParams: {},
    };
    const query = writeLink(state, keys);
    expect(query).not.toContain('x=');
    expect(query).not.toContain('y=');
    expect(query).toContain('verse=Genesis.1.1');
  });

  it('includes trop parameter', () => {
    const state: UrlState = {
      overlay: 'trop',
      overlayParams: {
        trop: 'etnachta',
      },
    };
    const query = writeLink(state, keys);
    expect(query).toContain('overlay=trop');
    expect(query).toContain('trop=etnachta');
  });

  it('includes category parameter (non-all)', () => {
    const state: UrlState = {
      overlay: 'references',
      overlayParams: {
        category: 'Midrash',
      },
    };
    expect(writeLink(state, keys)).toContain('category=Midrash');
  });

  it('omits overlay parameters with an empty value', () => {
    // Overlays leave a setting out entirely when it is at its default, so an
    // empty string means "nothing to say" rather than "set to empty".
    const state: UrlState = {
      overlay: 'references',
      overlayParams: {
        category: '',
      },
    };
    expect(writeLink(state, keys)).not.toContain('category=');
  });

  it("refuses overlay parameters that would collide with the link's or the text's keys", () => {
    const state: UrlState = {
      overlay: 'references',
      zoom: 2,
      square: 'Genesis.1.1',
      searchParams: { search: 'light' },
      overlayParams: { zoom: '9', [keys.square]: 'Exodus.2.2', search: 'dark' },
    };
    const query = new URLSearchParams(writeLink(state, keys));
    expect(query.get('zoom')).toBe('2');
    expect(query.get(keys.square)).toBe('Genesis.1.1');
    expect(query.get('search')).toBe('light');
  });

  it("gives an overlay none of the text's own keys, though it declares them", () => {
    const claiming: LinkKeys = {
      ...keys,
      overlayParams: () => [
        { key: keys.square, kind: 'token' },
        { key: 'search', kind: 'text' },
        { key: 'trop', kind: 'token' },
      ],
    };
    const state = readLink('?overlay=x&verse=Genesis.1.1&search=light&trop=etnachta', claiming);
    expect(state.overlayParams).toEqual({ trop: 'etnachta' });
  });

  it('includes search query', () => {
    const state: UrlState = {
      searchParams: { search: 'בראשית' },
      overlayParams: {},
    };
    const query = writeLink(state, keys);
    expect(query).not.toContain('overlay=');
    expect(query).toContain('search=');
  });

  it('encodes special characters in search query', () => {
    const state: UrlState = {
      searchParams: { search: 'test & special' },
      overlayParams: {},
    };
    expect(writeLink(state, keys)).toContain('search=test+%26+special');
  });

  it('builds complete query with multiple parameters', () => {
    const state: UrlState = {
      overlay: 'references',
      square: 'Exodus.20.1',
      zoom: 3.5,
      overlayParams: {
        category: 'Talmud',
      },
    };
    const query = writeLink(state, keys);
    expect(query).toContain('overlay=references');
    expect(query).toContain('verse=Exodus.20.1');
    expect(query).toContain('zoom=3.5');
    expect(query).toContain('category=Talmud');
  });

  it('handles negative pan positions', () => {
    const state: UrlState = {
      x: -100,
      y: -200,
      overlayParams: {},
    };
    const query = writeLink(state, keys);
    expect(query).toContain('x=-100');
    expect(query).toContain('y=-200');
  });

  it('handles zero pan positions', () => {
    const state: UrlState = {
      x: 0,
      y: 0,
      overlayParams: {},
    };
    const query = writeLink(state, keys);
    expect(query).toContain('x=0');
    expect(query).toContain('y=0');
  });
});

describe('readLink and writeLink roundtrip', () => {
  it('roundtrips minimal state', () => {
    const original: UrlState = { overlayParams: {} };
    const parsed = readLink(writeLink(original, keys), keys);
    expect(parsed).toEqual(original);
  });

  it('roundtrips full state', () => {
    const original: UrlState = {
      overlay: 'references',
      square: 'Psalms.23.1',
      zoom: 2.5,
      overlayParams: {
        category: 'Midrash',
      },
    };
    const parsed = readLink(writeLink(original, keys), keys);
    expect(parsed).toEqual(original);
  });

  it('roundtrips trop overlay', () => {
    const original: UrlState = {
      overlay: 'trop',
      overlayParams: {
        trop: 'sof-pasuk',
      },
    };
    const parsed = readLink(writeLink(original, keys), keys);
    expect(parsed).toEqual(original);
  });

  it('roundtrips search overlay with Hebrew', () => {
    const original: UrlState = {
      searchParams: { search: 'בראשית' },
      overlayParams: {},
    };
    const parsed = readLink(writeLink(original, keys), keys);
    expect(parsed).toEqual(original);
  });

  it('roundtrips pan positions', () => {
    const original: UrlState = {
      x: 100.5,
      y: -50.2, // Will be rounded to -50.2
      overlayParams: {},
    };
    const parsed = readLink(writeLink(original, keys), keys);
    expect(parsed.x).toBe(100.5);
    expect(parsed.y).toBe(-50.2);
  });
});

describe("a text's own keys", () => {
  const talmud: LinkKeys = {
    square: 'at',
    search: [{ key: 'search', kind: 'text' }],
    overlayParams: lookup,
    zoom: keys.zoom,
  };

  it('reads and writes the pinned square under the key its text names', () => {
    const state = readLink('?at=Berakhot.2a.1&verse=Genesis.1.1', talmud);
    expect(state.square).toBe('Berakhot.2a.1');
    expect(writeLink(state, talmud)).toBe('?at=Berakhot.2a.1');
  });

  it("reads only its text's search keys", () => {
    expect(readLink('?search=light&mode=w', talmud).searchParams).toEqual({ search: 'light' });
  });
});

describe("a text's fixed keys", () => {
  const fixed: LinkKeys = { ...keys, fixed: { day: 'yom-kippur' } };

  it('writes them first in every link', () => {
    expect(writeLink({ overlayParams: {} }, fixed)).toBe('?day=yom-kippur');
    expect(writeLink({ overlayParams: {}, zoom: 2 }, fixed)).toBe('?day=yom-kippur&zoom=2');
  });

  it('writes them into a story stop', () => {
    expect(writeLink({ overlayParams: {}, story: 's', stop: 'a' }, fixed)).toBe(
      '?day=yom-kippur&story=s&stop=a',
    );
  });

  it('does not read them as naming a view', () => {
    expect(linkKind(readLink('?day=shabbat', fixed))).toBe('nothing');
  });

  it('writes its own value, whatever the link said', () => {
    expect(writeLink(readLink('?day=pesach&zoom=2', fixed), fixed)).toBe('?day=yom-kippur&zoom=2');
  });

  it('does not let an overlay claim one of their keys', () => {
    const taken: LinkKeys = { ...keys, fixed: { trop: 'x' } };
    expect(readLink('?overlay=trop&trop=etnachta', taken).overlayParams).toEqual({});
    expect(writeLink({ overlay: 'trop', overlayParams: { trop: 'etnachta' } }, taken)).toBe(
      '?trop=x&overlay=trop',
    );
  });
});

describe('a story in the link', () => {
  it('reads a story and its stop together', () => {
    const state = readLink('?story=tour&stop=abraham_call', keys);
    expect(state.story).toBe('tour');
    expect(state.stop).toBe('abraham_call');
  });

  it('writes a story and its stop together', () => {
    expect(writeLink({ story: 'tour', stop: 'abraham_call', overlayParams: {} }, keys)).toBe(
      '?story=tour&stop=abraham_call',
    );
  });

  it('keeps a stop without a story', () => {
    expect(writeLink(readLink('?stop=abraham_call&fbclid=abc', keys), keys)).toBe(
      '?stop=abraham_call',
    );
  });

  it('writes a stop link as its stop alone, whatever else it names', () => {
    expect(
      writeLink(readLink('?stop=abraham_call&verse=Genesis.1.1&overlay=trop', keys), keys),
    ).toBe('?stop=abraham_call');
  });
});

describe('verseId', () => {
  it('converts simple book name', () => {
    const result = verseId('Genesis', 1, 1);
    expect(result).toBe('Genesis.1.1');
  });

  it('converts book name with spaces', () => {
    const result = verseId('I Samuel', 1, 5);
    expect(result).toBe('I.Samuel.1.5');
  });

  it('converts book name with multiple spaces', () => {
    const result = verseId('Song of Songs', 2, 3);
    expect(result).toBe('Song.of.Songs.2.3');
  });

  it('handles large chapter and verse numbers', () => {
    const result = verseId('Psalms', 119, 176);
    expect(result).toBe('Psalms.119.176');
  });

  it('handles book names already with dots (edge case)', () => {
    const result = verseId('I. Samuel', 1, 1);
    expect(result).toBe('I..Samuel.1.1');
  });
});

describe('parseVerseId', () => {
  it('parses simple verse reference', () => {
    const result = parseVerseId('Genesis.1.1');
    expect(result).toEqual({
      book: 'Genesis',
      chapter: 1,
      verse: 1,
    });
  });

  it('parses verse with dotted book name', () => {
    const result = parseVerseId('I.Samuel.1.5');
    expect(result).toEqual({
      book: 'I Samuel',
      chapter: 1,
      verse: 5,
    });
  });

  it('parses verse with multi-word book name', () => {
    const result = parseVerseId('Song.of.Songs.2.3');
    expect(result).toEqual({
      book: 'Song of Songs',
      chapter: 2,
      verse: 3,
    });
  });

  it('handles large chapter and verse numbers', () => {
    const result = parseVerseId('Psalms.119.176');
    expect(result).toEqual({
      book: 'Psalms',
      chapter: 119,
      verse: 176,
    });
  });

  it('returns null for malformed input (too few parts)', () => {
    expect(parseVerseId('Genesis.1')).toBeNull();
    expect(parseVerseId('Genesis')).toBeNull();
    expect(parseVerseId('1.1')).toBeNull();
  });

  it('returns null for non-numeric chapter', () => {
    const result = parseVerseId('Genesis.abc.1');
    expect(result).toBeNull();
  });

  it('returns null for non-numeric verse', () => {
    const result = parseVerseId('Genesis.1.abc');
    expect(result).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseVerseId('')).toBeNull();
  });

  it('returns null when book name is missing', () => {
    expect(parseVerseId('.1.1')).toBeNull();
  });

  it('handles edge case with consecutive dots in book', () => {
    const result = parseVerseId('I..Samuel.1.1');
    expect(result).toEqual({
      book: 'I  Samuel', // Double dot becomes double space when joined
      chapter: 1,
      verse: 1,
    });
  });
});

describe('parseVerseId, strictly', () => {
  it('reads a verse written as a link writes it', () => {
    expect(parseVerseId('I.Samuel.1.5')).toEqual({ book: 'I Samuel', chapter: 1, verse: 5 });
  });

  it('refuses any other spelling of the same verse', () => {
    expect(parseVerseId('I.Samuel.01.5')).toBeNull();
    expect(parseVerseId('I Samuel.1.5')).toBeNull();
    expect(parseVerseId('Berakhot.2a.1')).toBeNull();
  });

  it('refuses what is no verse at all', () => {
    expect(parseVerseId('I.Samuel')).toBeNull();
  });
});

describe('verseId and parseVerseId roundtrip', () => {
  it('roundtrips simple book', () => {
    const url = verseId('Genesis', 1, 1);
    const parsed = parseVerseId(url);
    expect(parsed).toEqual({
      book: 'Genesis',
      chapter: 1,
      verse: 1,
    });
  });

  it('roundtrips book with spaces', () => {
    const url = verseId('I Samuel', 10, 25);
    const parsed = parseVerseId(url);
    expect(parsed).toEqual({
      book: 'I Samuel',
      chapter: 10,
      verse: 25,
    });
  });

  it('roundtrips multi-word book', () => {
    const url = verseId('Song of Songs', 8, 14);
    const parsed = parseVerseId(url);
    expect(parsed).toEqual({
      book: 'Song of Songs',
      chapter: 8,
      verse: 14,
    });
  });
});

describe('sparse and malformed queries', () => {
  it('ignores a bare word that names no parameter', () => {
    const state = readLink('?commentary', keys);
    // Should parse as empty since it's not a valid param
    expect(state).toEqual({ overlayParams: {} });
  });

  it('handles queries with only verse (common sharing pattern)', () => {
    const state = readLink('?verse=Psalms.23.1', keys);
    expect(state.square).toBe('Psalms.23.1');
    expect(state.overlay).toBeUndefined();
  });

  it('reads a malformed zoom by its leading number', () => {
    const state = readLink('?zoom=2.5x', keys);
    // parseFloat('2.5x') returns 2.5, which is valid
    expect(state.zoom).toBe(2.5);
  });

  it('accepts a category name containing a space', () => {
    const state = readLink('?overlay=references&category=Modern%20Commentary', keys);
    expect(state.overlayParams.category).toBe('Modern Commentary');
  });
});

describe('special character encoding', () => {
  it('handles Hebrew characters in search queries', () => {
    const state: UrlState = {
      searchParams: { search: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים' },
      overlayParams: {},
    };
    const parsed = readLink(writeLink(state, keys), keys);
    expect(parsed.searchParams?.search).toBe('בְּרֵאשִׁית בָּרָא אֱלֹהִים');
  });

  it('handles ampersands in search queries', () => {
    const state: UrlState = {
      searchParams: { search: 'heaven & earth' },
      overlayParams: {},
    };
    const parsed = readLink(writeLink(state, keys), keys);
    expect(parsed.searchParams?.search).toBe('heaven & earth');
  });

  it('handles quotes in search queries', () => {
    const state: UrlState = {
      searchParams: { search: '"In the beginning"' },
      overlayParams: {},
    };
    const parsed = readLink(writeLink(state, keys), keys);
    expect(parsed.searchParams?.search).toBe('"In the beginning"');
  });

  it('handles special punctuation in search', () => {
    const state: UrlState = {
      searchParams: { search: 'word1, word2; word3!' },
      overlayParams: {},
    };
    const parsed = readLink(writeLink(state, keys), keys);
    expect(parsed.searchParams?.search).toBe('word1, word2; word3!');
  });

  it('handles plus signs in search queries', () => {
    const state: UrlState = {
      searchParams: { search: 'word+with+plus' },
      overlayParams: {},
    };
    const parsed = readLink(writeLink(state, keys), keys);
    expect(parsed.searchParams?.search).toBe('word+with+plus');
  });

  it('handles equals signs in search queries', () => {
    const state: UrlState = {
      searchParams: { search: 'test=value' },
      overlayParams: {},
    };
    const parsed = readLink(writeLink(state, keys), keys);
    expect(parsed.searchParams?.search).toBe('test=value');
  });

  it('handles slashes in category names', () => {
    const state: UrlState = {
      overlay: 'references',
      overlayParams: {
        category: 'Talmud/Mishnah',
      },
    };
    const parsed = readLink(writeLink(state, keys), keys);
    expect(parsed.overlayParams.category).toBe('Talmud/Mishnah');
  });
});

describe('edge cases and error handling', () => {
  it('handles very long search queries', () => {
    const longQuery = 'a'.repeat(1000);
    const state: UrlState = {
      searchParams: { search: longQuery },
      overlayParams: {},
    };
    const parsed = readLink(writeLink(state, keys), keys);
    expect(parsed.searchParams?.search).toBe(longQuery);
  });

  it('handles extreme zoom values at boundaries', () => {
    expect(readLink('?zoom=0.1', keys).zoom).toBe(0.1);
    expect(readLink('?zoom=10', keys).zoom).toBe(10);
    expect(readLink('?zoom=0.09999', keys).zoom).toBeUndefined();
    expect(readLink('?zoom=10.0001', keys).zoom).toBeUndefined();
  });

  it('handles very large pan positions', () => {
    const state = readLink('?x=999999&y=-999999', keys);
    expect(state.x).toBe(999999);
    expect(state.y).toBe(-999999);
  });

  it('handles decimal pan positions', () => {
    const state = readLink('?x=123.456789&y=987.654321', keys);
    expect(state.x).toBe(123.456789);
    expect(state.y).toBe(987.654321);
  });

  it('handles empty overlay parameter', () => {
    const state = readLink('?overlay=', keys);
    expect(state.overlay).toBeUndefined();
  });

  it('handles multiple question marks (malformed)', () => {
    const state = readLink('?overlay=trop&trop=???', keys);
    expect(state.overlayParams.trop).toBe('???');
  });

  it('preserves exact trop mark names', () => {
    const tropMarks = ['sof-pasuk', 'etnachta', 'segol', 'zakef-katan', 'pashta'];
    tropMarks.forEach((trop) => {
      const state: UrlState = {
        overlay: 'trop',
        overlayParams: { trop },
      };
      const parsed = readLink(writeLink(state, keys), keys);
      expect(parsed.overlayParams.trop).toBe(trop);
    });
  });

  it('handles verse references with very large numbers', () => {
    const verse = verseId('Psalms', 119, 176);
    const parsed = parseVerseId(verse);
    expect(parsed).toEqual({
      book: 'Psalms',
      chapter: 119,
      verse: 176,
    });
  });

  it('handles verse references with zero (invalid but handled)', () => {
    const parsed = parseVerseId('Genesis.0.0');
    expect(parsed).toEqual({
      book: 'Genesis',
      chapter: 0,
      verse: 0,
    });
    // Note: validation of whether chapter/verse exist is separate concern
  });

  it('handles multiple consecutive dots in verse', () => {
    const parsed = parseVerseId('Genesis..1.1');
    expect(parsed).toEqual({
      book: 'Genesis ', // Dot becomes space when parts are joined
      chapter: 1,
      verse: 1,
    });
  });

  it('handles a query with no parameters', () => {
    const state = readLink('', keys);
    expect(state).toEqual({ overlayParams: {} });
  });

  it('handles duplicate parameters (URLSearchParams takes first)', () => {
    const state = readLink('?overlay=trop&overlay=search', keys);
    expect(state.overlay).toBe('trop'); // URLSearchParams.get() returns first value
  });
});

describe('overlay-supplied parameters', () => {
  it('reads only the keys the active overlay declares', () => {
    // "category" belongs to commentary, not to trop
    const state = readLink('?overlay=trop&trop=etnachta&category=x', keys);
    expect(state.overlayParams).toEqual({ trop: 'etnachta' });
  });

  it('ignores keys no overlay declared', () => {
    const state = readLink('?overlay=trop&trop=etnachta&nonsense=1', keys);
    expect(state.overlayParams).toEqual({ trop: 'etnachta' });
  });

  it('reads nothing for an overlay that declares no parameters', () => {
    const state = readLink('?overlay=text-dating&search=light', keys);
    expect(state.overlayParams).toEqual({});
  });

  it('reads nothing when no overlay is active', () => {
    const state = readLink('?search=light&trop=etnachta', keys);
    expect(state.overlayParams).toEqual({});
  });

  it('falls back to the default when the value is outside the set the overlay allows', () => {
    const state = readLink('?overlay=haftarah&custom=yemenite', keys);
    expect(state.overlayParams.custom).toBe('ashkenazi');
  });

  it('accepts every value in the set the overlay allows', () => {
    for (const custom of ['ashkenazi', 'sephardi']) {
      const state = readLink(`?overlay=haftarah&custom=${custom}`, keys);
      expect(state.overlayParams.custom).toBe(custom);
    }
  });

  it('refuses an overlay key that collides with a core key', () => {
    const collidingLookup = () => [{ key: 'zoom', kind: 'token' } as const];
    const state = readLink('?overlay=trop&zoom=3', { ...keys, overlayParams: collidingLookup });
    expect(state.zoom).toBe(3);
    expect(state.overlayParams).toEqual({});
  });

  it('writes back whatever the overlay reported, without inspecting it', () => {
    const state: UrlState = {
      overlay: 'brand-new-overlay',
      overlayParams: { anything: 'at all', another: '7' },
    };
    const query = writeLink(state, keys);
    expect(query).toContain('anything=at+all');
    expect(query).toContain('another=7');
  });
});

describe('validateOverlayParams defaults', () => {
  const specs = [
    { key: 'category', kind: 'category', default: 'total' },
    { key: 'note', kind: 'token' },
  ] as const satisfies readonly UrlParamSpec[];

  it('fills a declared default when the key is absent', () => {
    expect(validateOverlayParams(specs, {})).toEqual({ category: 'total' });
  });

  it('fills a declared default when the value is rejected', () => {
    expect(validateOverlayParams(specs, { category: '<script>' })).toEqual({
      category: 'total',
    });
  });

  it('prefers a valid supplied value over the default', () => {
    expect(validateOverlayParams(specs, { category: 'Midrash' })).toEqual({
      category: 'Midrash',
    });
  });

  it('leaves a key with no declared default absent', () => {
    expect(validateOverlayParams(specs, {})).not.toHaveProperty('note');
  });
});

describe('the search in a link', () => {
  it('is read whatever overlay is on', () => {
    const state = readLink('?overlay=references&search=אברם&mode=w', keys);
    expect(state.overlay).toBe('references');
    expect(state.searchParams).toEqual({ search: 'אברם', mode: 'w' });
  });

  it('is left out of a link that does not search', () => {
    expect(readLink('?overlay=references', keys).searchParams).toBeUndefined();
  });

  it('is written first, before the overlay it sits over', () => {
    const query = writeLink(
      {
        searchParams: { search: 'אברם' },
        overlay: 'references',
        overlayParams: { category: 'Liturgy' },
      },
      keys,
    );
    expect(query).toBe(`?search=${encodeURIComponent('אברם')}&overlay=references&category=Liturgy`);
  });
});

describe('a token parameter with allowed values and a default', () => {
  it('parses the Sephardi custom', () => {
    const state = readLink('?overlay=haftarah&custom=sephardi', keys);
    expect(state.overlayParams.custom).toBe('sephardi');
  });

  it('parses the Ashkenazi custom', () => {
    const state = readLink('?overlay=haftarah&custom=ashkenazi', keys);
    expect(state.overlayParams.custom).toBe('ashkenazi');
  });

  it('roundtrips the Sephardi custom', () => {
    const original: UrlState = {
      overlay: 'haftarah',
      overlayParams: { custom: 'sephardi' },
    };
    const query = writeLink(original, keys);
    expect(query).toContain('custom=sephardi');
    expect(readLink(query, keys)).toEqual(original);
  });
});

describe('whole links that search', () => {
  const links: Array<[string, Record<string, string>]> = [
    ['?search=%D7%91%D7%A8%D7%90%D7%A9%D7%99%D7%AA', { search: 'בראשית' }],
    ['?search=light&mode=w', { search: 'light', mode: 'w' }],
    ['?search=light,%D7%A2%D7%9C%D7%94&mode=w,r', { search: 'light,עלה', mode: 'w,r' }],
  ];

  links.forEach(([query, expected]) => {
    it(`parses ${query}`, () => {
      const state = readLink(query, keys);
      expect(state.searchParams).toEqual(expected);
      expect(state.overlayParams).toEqual({});
    });
  });
});

describe('verseIdOfRef', () => {
  it.each([
    { book: 'Psalms', chapter: 84, verse: 5 },
    { book: 'II Samuel', chapter: 7, verse: 14 },
    { book: 'Song of Songs', chapter: 1, verse: 2 },
  ])('gives the id of the verse verseRef writes, $book', (verse) => {
    expect(verseIdOfRef(verseRef(verse))).toBe(verseId(verse.book, verse.chapter, verse.verse));
  });
});

describe('passageRef', () => {
  it('writes a single verse as verseRef does', () => {
    const verse = { book: 'I Samuel', chapter: 3, verse: 17 };
    expect(passageRef(verse.book, verse)).toBe(verseRef(verse));
  });

  it('writes a chapter, a range within one, and a range across chapters differently', () => {
    const written = [
      passageRef('Genesis', { chapter: 1 }),
      passageRef('Genesis', { chapter: 1, verse: 1 }, { chapter: 1, verse: 3 }),
      passageRef('Genesis', { chapter: 1, verse: 1 }, { chapter: 2, verse: 3 }),
      passageRef('Genesis', { chapter: 1 }, { chapter: 2 }),
    ];
    expect(new Set(written).size).toBe(written.length);
  });
});
