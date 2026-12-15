// Reads a reference to the Talmud, such as "Berakhot 3b:4" or ברכות ג:.

import {
  foldFinalLetters,
  hebrewOrEnglish,
  soundOfName,
  withoutPointsOrGeresh,
  writtenNumber,
} from '@torahmap/hebrew';
import type { GoTo, Reference } from '@torahmap/kit/contracts/text.ts';
import { eachWord, namedBy, referenceReader, type Token } from '@torahmap/kit/text/references.ts';
import type { TalmudAmud, TalmudTractate } from './data.ts';
import { dafRef, talmudId, talmudRef } from './layout.ts';
import type { TalmudIdentity } from './types.ts';

type Side = TalmudAmud['amud'];

export const EXAMPLES = ['Berakhot 17a'];

/** A tractate as the reader needs it: its names and how many segments each amud has. */
export type ReferencedTractate = Pick<TalmudTractate, 'name' | 'hebrewName'> & {
  amudim: readonly Pick<TalmudAmud, 'daf' | 'amud' | 'segmentCount'>[];
};

// The abbreviations readers write tractates as, matched only as written.
export const ABBREVIATIONS: Record<string, readonly string[]> = {
  'Bava Kamma': ['BK', 'ב״ק'],
  'Bava Metzia': ['BM', 'ב״מ'],
  'Bava Batra': ['BB', 'ב״ב'],
  'Rosh Hashanah': ['RH', 'ר״ה'],
  'Moed Katan': ['MK', 'מו״ק'],
  'Avodah Zarah': ['AZ', 'ע״ז'],
};

// Common spellings the sound of a name does not reach: s for t inside a name, or a sound two
// tractates share, as Shabbat and Shevuot do.
export const ASHKENAZI_NAMES: Record<string, readonly string[]> = {
  Shabbat: ['Shabbos', 'Shabat'],
  Shevuot: ['Shevuos', 'Shvuot', 'Shvuos'],
  'Bava Batra': ['Bava Basra'],
  Ketubot: ['Kesubos'],
  Keritot: ['Kerisos'],
  Arakhin: ['Erchin'],
};

// Names as written, then as they sound.
const FOLDS = [eachWord(foldFinalLetters), eachWord(soundOfName)];

const FILLER = new Set(['daf', 'amud', 'page', 'דף', 'עמוד']);
const SIDES: Record<string, Side> = { a: 'a', b: 'b', עא: 'a', עב: 'b' };
// Hebrew writes the side as the mark after the daf: ג. is 3a, ג: is 3b.
const MARKED: Record<string, Side> = { '.': 'a', ':': 'b' };
const HEBREW_SIDES: Record<string, Side> = { א: 'a', ב: 'b' };

interface Place {
  daf: number;
  side?: Side;
  segment?: number;
}

/** The page and segment `tokens` give after the tractate's name, or null when they give none. */
function pageIn(tokens: readonly Token[]): Place | null {
  const [first, ...rest] = tokens;
  if (!first) return null;
  const latin = /^\d+$/.test(first.text);
  const daf = writtenNumber(first.text);
  if (daf === null) return null;

  let side = latin ? undefined : MARKED[first.mark];
  if (!side && rest[0]) {
    side = SIDES[rest[0].text] ?? (latin ? undefined : HEBREW_SIDES[rest[0].text]);
    if (side) rest.shift();
  }
  if (rest.length === 0) return { daf, side };
  if (!side || rest.length > 1) return null;
  const segment = writtenNumber(rest[0].text);
  return segment === null ? null : { daf, side, segment };
}

/** The place `rest`, after the tractate's name, gives in `tractate`: all of it, a daf, an amud or a segment. */
function placeIn(tractate: ReferencedTractate, rest: Token[]): Reference | null {
  const place = rest.length === 0 ? null : pageIn(rest);
  if (rest.length > 0 && !place) return null;

  const found: TalmudIdentity[] = [];
  for (const { daf, amud, segmentCount } of tractate.amudim) {
    if (place && (daf !== place.daf || (place.side && amud !== place.side))) continue;
    for (let segment = 1; segment <= segmentCount; segment++) {
      if (place?.segment !== undefined && segment !== place.segment) continue;
      found.push({ tractate: tractate.name, daf, amud, segment });
    }
  }
  if (found.length === 0) return null;

  const ids = found.map(talmudId);
  if (place?.segment !== undefined) return { ref: talmudRef(found[0]), ids };
  const ref = place
    ? dafRef({ tractate: tractate.name, daf: place.daf, amud: place.side })
    : tractate.name;
  return { ref, ids };
}

/** Reads a reference to one of `tractates`: a tractate, a daf, an amud or a segment. */
export function segmentReader(tractates: readonly ReferencedTractate[]): Omit<GoTo, 'examples'> {
  const { read, complete } = referenceReader({
    named: tractates.map((tractate) =>
      namedBy(tractate, [
        // A tractate's English name is its Hebrew name in English letters.
        { names: [tractate.name, tractate.hebrewName], spelled: true },
        { names: ABBREVIATIONS[tractate.name] },
        { names: ASHKENAZI_NAMES[tractate.name], spelled: true },
      ]),
    ),
    folds: FOLDS,
    clean: withoutPointsOrGeresh,
    filler: FILLER,
    place: placeIn,
  });
  return {
    read,
    complete,
    languageOf: hebrewOrEnglish,
  };
}
