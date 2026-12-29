/** A layout failure accepted for now: why, and exactly what it measures. */
export interface Known {
  reason: string;
  violations: string[];
}

/**
 * Controls accepted for now under the touch minimum, wherever they show: the verse popup's link to
 * the text's source, and its close button. Named without a size, which the platform's fonts change.
 */
export const SMALL_CONTROLS = ['a.sefaria-link', 'button.close-btn'];

/** Typing in a finder or opening a search word focuses a box, and the phone sheet makes room. */
const FULL_SHEET: Known = {
  reason: 'A focused text box opens the phone sheet to full height, over the map.',
  violations: ['#canvas overlaps #panel by 390×232px'],
};

/** A tall liturgy day is fitted before the phone sheet opens, and keeps that view as it does. */
const TALL_DAY: Known = {
  reason: 'The opening view is fitted to the whole day before the phone sheet shrinks the map.',
  violations: ['button.day-button is hidden'],
};

/**
 * Layout failures accepted for now, keyed "<state>/<screen>/<rule>". A known
 * failure whose violations change — fixed, or joined by another — fails the
 * run, so update or remove its entry when it does.
 */
export const KNOWN: Record<string, Known> = {
  'talmud-rabbis-typing/phone/map-clear-of-panel': FULL_SHEET,
  'explore-search/phone/map-clear-of-panel': FULL_SHEET,
  'explore-search-place/phone/map-clear-of-panel': FULL_SHEET,
  'explore-search-place-and-hits/phone/map-clear-of-panel': FULL_SHEET,
  'explore-search-phrase/phone/map-clear-of-panel': FULL_SHEET,
  'explore-search-related/phone/map-clear-of-panel': FULL_SHEET,
  'explore-search-related-added/phone/map-clear-of-panel': FULL_SHEET,
  'liturgy-default/phone/expected-shown': {
    reason: TALL_DAY.reason,
    violations: ['button.day-button is cut off at the top edge'],
  },
  'liturgy-shabbat/phone/expected-shown': TALL_DAY,
  'liturgy-yom-tov/phone/expected-shown': TALL_DAY,
  'liturgy-rosh-hashanah/phone/expected-shown': TALL_DAY,
  'liturgy-yom-kippur/phone/expected-shown': TALL_DAY,
  'explore-search-related-added/phone/expected-shown': {
    reason: FULL_SHEET.reason,
    violations: ['#map-legend is hidden'],
  },
};
