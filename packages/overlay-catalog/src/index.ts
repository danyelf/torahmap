// What a Cloudflare Worker (or anything else outside the map) can know about an
// overlay without pulling in its drawing code, which imports CSS and touches
// the DOM: its id, name, description and the URL parameters it owns; and the
// search's, which together make a Tanakh link's keys.

import {
  TERM_SEARCH_PARAMS,
  writeLink,
  type LinkKeys,
  type UrlState,
  type UrlParamSpec,
  type OverlayParamSpecLookup,
} from '@torahmap/link';

export interface OverlayEntry<S extends readonly UrlParamSpec[] = readonly UrlParamSpec[]> {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly urlParams?: S;
}

const REFERENCES_PARAMS = [
  { key: 'category', kind: 'category', default: 'total' },
] as const satisfies readonly UrlParamSpec[];

/**
 * The commentators References offers one at a time, as its menu shows them and its link carries
 * them; `process_sefaria_links.py` keeps the same list.
 */
export const COMMENTATORS = ['Rashi', 'Ramban', 'Ibn Ezra', 'Radak', 'Abarbanel'] as const;

export const REFERENCES = {
  id: 'references',
  name: 'References',
  description:
    'References to the Tanakh from later texts. Shades each verse by how often it is cited: ' +
    'the brighter the verse, the more commentary Sefaria records on it. Filter by type of ' +
    'commentary, or choose a commentator to see where they comment.',
  urlParams: REFERENCES_PARAMS,
} as const satisfies OverlayEntry;

export const LITURGY_OVERLAY = {
  id: 'liturgy',
  name: 'Liturgy',
  description:
    'How many times five days of Ashkenazi prayer services quote each verse. The days are a ' +
    'weekday, Shabbat, Yom Tov, Rosh Hashanah and Yom Kippur, from the Koren prayer books.',
} as const satisfies OverlayEntry;

/** The two chant systems the trop overlay has a tab for, the first shown by default. */
export const TROP_TABS = ['prose', 'poetic'] as const;

const TROP_PARAMS = [
  { key: 'trop', kind: 'token' },
  { key: 'tab', kind: 'token', allowed: TROP_TABS, default: TROP_TABS[0] },
] as const satisfies readonly UrlParamSpec[];

export const TROP = {
  id: 'trop',
  name: 'Trop',
  description: 'Shows the frequency of cantillation marks.',
  urlParams: TROP_PARAMS,
} as const satisfies OverlayEntry;

/** The customs the haftarah overlay offers, in the order it offers them. */
export const HAFTARAH_CUSTOMS = ['ashkenazi', 'sephardi'] as const;

const HAFTARAH_PARAMS = [
  { key: 'custom', kind: 'token', allowed: HAFTARAH_CUSTOMS, default: 'ashkenazi' },
  // A reading's name, e.g. "Lech Lecha" or "Tisha B'Av, Morning".
  { key: 'reading', kind: 'token' },
] as const satisfies readonly UrlParamSpec[];

export const HAFTARAH = {
  id: 'haftarah',
  name: 'Haftarah',
  description:
    'Each Torah portion and its haftarah, the passage from the Prophets read with it, ' +
    'share a color. Toggle to Ashkenazi or Sephardi tradition.',
  urlParams: HAFTARAH_PARAMS,
} as const satisfies OverlayEntry;

export const VERSE_LENGTH = {
  id: 'verse-length',
  name: 'Verse Length',
  description: "Color corresponds to each verse's length in Hebrew words.",
} as const satisfies OverlayEntry;

/** The shortest runs of words, as the words in a row two verses must share to be echoes. */
export const ECHO_WORDS = ['4', '5', '6', '7', '8', '9', '10'] as const;

const ECHOES_PARAMS = [
  { key: 'words', kind: 'token', allowed: ECHO_WORDS, default: '5' },
] as const satisfies readonly UrlParamSpec[];

export const ECHOES = {
  id: 'echoes',
  name: 'Echoes',
  description: 'Verses that share a phrase across the entire Tanakh.',
  urlParams: ECHOES_PARAMS,
} as const satisfies OverlayEntry;

export const TEXT_DATING = {
  id: 'text-dating',
  name: 'Text Dating',
  description:
    'For each passage, the period modern scholarship dates it to, from before the monarchy to the ' +
    'Hellenistic era. Pin a verse to see the date and why.',
} as const satisfies OverlayEntry;

/** Every overlay the menu offers, in the order it offers them. */
export const OVERLAYS = [
  REFERENCES,
  LITURGY_OVERLAY,
  TROP,
  HAFTARAH,
  VERSE_LENGTH,
  ECHOES,
  TEXT_DATING,
] as const;

export type OverlayId = (typeof OVERLAYS)[number]['id'];

const BY_ID: ReadonlyMap<string, OverlayEntry> = new Map(OVERLAYS.map((e) => [e.id, e]));

/** The link keys an overlay declares, by id; undefined for an unknown id. */
export const overlayParamSpecs: OverlayParamSpecLookup = (id) => BY_ID.get(id)?.urlParams;

/** The link key holding each search term's chosen meanings. */
export const MEANINGS_KEY = 'm';

/** The search's keys, read whatever overlay is on; no overlay may claim them. */
export const SEARCH_URL_PARAMS = [
  ...TERM_SEARCH_PARAMS,
  { key: MEANINGS_KEY, kind: 'names' },
] as const satisfies readonly UrlParamSpec[];

export const SEARCH_KEYS: ReadonlySet<string> = new Set(SEARCH_URL_PARAMS.map((p) => p.key));

/** The keys of a Tanakh link, which the map and the Worker read alike. */
export const LINK_KEYS: LinkKeys = {
  square: 'verse',
  search: SEARCH_URL_PARAMS,
  overlayParams: overlayParamSpecs,
  zoom: { min: 0.1, max: 10, start: 1 },
};

/** An overlay's display name, by id; undefined for an unknown id. */
export const overlayName = (id: string): string | undefined => BY_ID.get(id)?.name;

// Queries of links to the Tanakh's map; tanakhUrl in @torahmap/site gives the address.
const tanakhQuery = (view: UrlState) => writeLink(view, LINK_KEYS);

/** The Tanakh's map on `verse`, with the References overlay shaded by `category`. */
export const referencesLink = (verse: string, category: string): string =>
  tanakhQuery({ square: verse, overlay: REFERENCES.id, overlayParams: { category } });

/** The Tanakh's map with `verse` pinned and the Liturgy overlay on: seen by `camera`, or else close
 *  up on the verse. */
export const liturgyLink = (
  verse: string,
  camera: Pick<UrlState, 'x' | 'y' | 'zoom'> = { zoom: 3.5 },
): string =>
  tanakhQuery({ square: verse, ...camera, overlay: LITURGY_OVERLAY.id, overlayParams: {} });
