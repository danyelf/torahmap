// Search's offers to go to the places its words name, read as the Go to box reads them.

import type { GoTo, Reference } from '@torahmap/kit/contracts/text.ts';
import { CONTROL } from '@torahmap/kit/controls/controls.ts';
import { MOST_TYPED } from './goTo.ts';
import './styles/search-places.css';

// A word that fits more names than this, as "article" does in the Act, picks out none of them.
const MOST_NAMES = 3;

/** The place `word` names, or the few with a word it starts, as "Samuel" does in two. */
export function placesNamed(goTo: Pick<GoTo, 'read' | 'complete'>, word: string): Reference[] {
  if (word.length > MOST_TYPED) return [];
  const found = goTo.read(word, true);
  if (found) return [found];
  const names = goTo.complete(word);
  if (names.length > MOST_NAMES) return [];
  return names.map((name) => goTo.read(name)).filter((place) => place !== null);
}

/** Lists in `container` the places `words` name; a click hands one to `take` with its word. */
export function drawSearchPlaces(
  container: HTMLElement | null,
  goTo: Pick<GoTo, 'read' | 'complete'>,
  words: readonly string[],
  take: (place: Reference, word: string) => void,
): void {
  if (!container) return;
  const offers = new Map(
    words.flatMap((word) =>
      placesNamed(goTo, word).map((place) => [place.ref, { place, word }] as const),
    ),
  );
  // Redrawing the same offers would drop the focus from one.
  const shown = [...offers].map(([ref, { word }]) => `${ref}\t${word}`).join('\n');
  if (container.dataset.shown === shown) return;
  container.dataset.shown = shown;
  container.replaceChildren(
    ...[...offers.values()].map(({ place, word }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `${CONTROL.button} search-place`;
      button.textContent = `Go to: ${place.ref}`;
      button.addEventListener('click', () => take(place, word));
      return button;
    }),
  );
}
