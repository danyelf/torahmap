// The player's bar: ▶, the speed, the scrubber, and the caption over them.

import type { Camera } from '@torahmap/engine';
import { anchor, torahmapIcon } from '@torahmap/kit/text/links.ts';
import type { Place, ServiceFile, Stop } from '@torahmap/liturgy/animated/service.ts';
import { LITURGY_MAP_NAME, siddurIcon } from '@torahmap/liturgy/icons.ts';
import { parseVerseId, verseRef } from '@torahmap/link/tanakh';
import { liturgyQuery } from '@torahmap/overlay-catalog';
import { tanakhUrl } from '@torahmap/site';
import { colorToCss } from '@torahmap/utils';
import { lineColor } from './colors.ts';
import type { Clock } from './clock.ts';
import { make } from './make.ts';

const ICONS = { play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z' };
/** What the speed button steps through, as a multiple of the normal pace. */
const SPEEDS = [0.5, 1, 2, 4];
const speedName = (speed: number) => `${speed === 0.5 ? '½' : speed}×`;
// What Space already works, when it has the focus; not a link, so that Space plays on after one.
const USES_SPACE =
  'button, select, textarea, input:not([type="range"]), [contenteditable]:not([contenteditable="false"])';

/** What the arrow keys work in themselves; the slider among them. */
const USES_ARROWS = 'select, textarea, input, [contenteditable]:not([contenteditable="false"])';

/** The track: each stop's share of the width in its line's color. */
function trackColors(file: ServiceFile, stops: Stop[]): string {
  const bands = stops.map(({ line }, i) => {
    const [from, to] = [i, i + 1].map((k) => `${((100 * k) / stops.length).toFixed(3)}%`);
    return `${colorToCss(lineColor(file, line))} ${from} ${to}`;
  });
  return `linear-gradient(to right, ${bands.join(', ')})`;
}

// How many of its line's words the caption has for a place, and how many of them come before its
// quote.
const EXCERPT_WORDS = 20;
const LEAD_IN = 3;

/**
 * A place's words in its line, in two boxes, so that a narrow screen cuts what comes before the
 * marked words first and the end of the line next (siddur.css).
 */
function wordBoxes(line: string[], { at, marked }: Place): HTMLElement[] {
  const from = Math.max(0, at - LEAD_IN);
  const shown = line.slice(from, from + EXCERPT_WORDS);
  const nodes = shown.map((word, i) => (marked.includes(from + i) ? make('b', '', word) : word));
  const spaced = (some: (Node | string)[]) => some.flatMap((node) => [node, ' ']);
  const start = Math.max(
    0,
    nodes.findIndex((node) => typeof node !== 'string'),
  );
  const before = [...(from > 0 ? ['… '] : []), ...spaced(nodes.slice(0, start)).slice(0, -1)];
  const rest = [
    ...spaced(nodes.slice(start)),
    ...(from + EXCERPT_WORDS < line.length ? ['…'] : []),
  ];
  const boxes = [make('span', 'words-rest', ...rest)];
  // Cut to nothing, a box still keeps the character next to the marked words: a space, not a letter.
  const edge = '\u00a0';
  if (before.length > 0) {
    boxes.unshift(make('span', 'words-before', make('bdi', '', ...before, edge)));
  }
  return boxes;
}

export function createBar(
  container: HTMLElement,
  file: ServiceFile,
  stops: Stop[],
  on: { toggle(): void; seek(stop: number): void; hold(stop: number): void },
  camera: () => Camera,
): {
  show(clock: Clock): void;
  /** Links each verse named to where `sentenceUrl` finds it on the liturgy map, if anywhere. */
  linkSentences(sentenceUrl: (verse: string) => string | null): void;
  readonly speed: number;
} {
  const last = stops.length - 1;

  const button = make('button', 'player-play');
  button.type = 'button';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path /></svg>';
  const icon = button.querySelector('path')!;
  button.addEventListener('click', on.toggle);
  window.addEventListener('keydown', (e) => {
    if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement | null)?.closest?.(USES_SPACE)) return;
    e.preventDefault();
    if (!e.repeat) on.toggle();
  });

  const speedButton = make('button', 'player-speed');
  speedButton.type = 'button';
  let speed = 1;
  const showSpeed = () => {
    speedButton.textContent = speedName(speed);
    speedButton.setAttribute('aria-label', `Speed ${speedName(speed)}`);
  };
  showSpeed();
  // A press leaves the focus where it was, so that Space goes on playing and pausing; Tab still
  // reaches the button.
  speedButton.addEventListener('mousedown', (e) => e.preventDefault());
  speedButton.addEventListener('click', () => {
    speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    showSpeed();
  });

  const slider = make('input', '');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(last);
  slider.setAttribute('aria-label', 'Place in the service');
  slider.addEventListener('input', () => on.seek(slider.valueAsNumber));
  // As the slider does with the focus: → is on through the service, though the map reads leftward.
  window.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement | null)?.closest?.(USES_ARROWS)) return;
    const stop = slider.valueAsNumber + by;
    if (stop < 0 || stop > last) return;
    slider.value = String(stop);
    on.seek(stop);
  });
  const scrubber = make('div', 'player-scrubber', slider);
  scrubber.style.setProperty('--track', trackColors(file, stops));

  // The slider itself takes only keys: on a phone it moves only when its thin thumb is hit.
  let dragging = false;
  const seekTo = (e: PointerEvent) => {
    const { left, width } = scrubber.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (e.clientX - left) / width));
    on.seek(Math.round(share * last));
  };
  scrubber.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // Else the press takes the focus from the slider again.
    e.preventDefault();
    slider.focus({ preventScroll: true });
    scrubber.setPointerCapture(e.pointerId);
    dragging = true;
    seekTo(e);
  });
  scrubber.addEventListener('pointermove', (e) => {
    if (dragging) seekTo(e);
  });
  for (const end of ['pointerup', 'pointercancel']) {
    scrubber.addEventListener(end, () => (dragging = false));
  }

  const [part, section, verse] = ['part', 'section', 'verse'].map((name) =>
    make('span', `caption-${name}`),
  );
  const words = make('span', 'caption-words');
  words.lang = 'he';
  const verseName = make('span', '');
  const verseLink = anchor('', '');
  verseLink.append(torahmapIcon(), verseName);
  const sentenceLink = anchor('', '');
  sentenceLink.className = 'caption-siddur';
  sentenceLink.title = LITURGY_MAP_NAME;
  sentenceLink.append(siddurIcon(false));
  sentenceLink.hidden = true;
  verse.append(verseLink, sentenceLink);
  const caption = make('p', 'player-caption', make('span', 'caption-place', part, section, verse));
  caption.append(words);
  container.append(caption, button, speedButton, scrubber);

  const textOf = ({ line }: Stop) => file.text[file.lines[line].text];
  const namesOf = (stop: Stop): string[] => [
    file.parts[file.lines[stop.line].part],
    textOf(stop).section,
    verseRef(parseVerseId(stop.place.verses[0])!),
  ];

  let captioned = -1;
  // At the press, since while playing the caption can change before the release; the click is for
  // the keyboard's Enter.
  for (const link of [verseLink, sentenceLink]) {
    for (const press of ['pointerdown', 'click']) {
      link.addEventListener(press, () => {
        aimLinks();
        on.hold(captioned);
      });
    }
  }

  let sentenceUrl: (verse: string) => string | null = () => null;

  /** Points the links at the verse named, on a Tanakh map standing where this one stands. */
  function aimLinks(): void {
    const [verse] = stops[captioned].place.verses;
    verseLink.href = tanakhUrl(liturgyQuery(verse, camera()), __LIVE__);
    const sentence = sentenceUrl(verse);
    sentenceLink.hidden = sentence === null;
    if (sentence !== null) sentenceLink.href = sentence;
  }

  return {
    get speed() {
      return speed;
    },
    linkSentences(find) {
      sentenceUrl = find;
      if (captioned >= 0) aimLinks();
    },
    show(clock) {
      icon.setAttribute('d', clock.playing ? ICONS.pause : ICONS.play);
      button.setAttribute('aria-label', clock.playing ? 'Pause' : 'Play');

      // Where the clock is heading, not where it has got to, so the thumb stays under the finger.
      const thumb = Math.floor(clock.target);
      slider.value = String(thumb);
      slider.setAttribute('aria-valuetext', namesOf(stops[thumb]).join(', '));

      const reached = Math.floor(clock.position);
      if (reached === captioned) return;
      captioned = reached;
      const names = namesOf(stops[reached]);
      [part, section, verseName].forEach((element, i) => (element.textContent = names[i]));
      aimLinks();
      words.replaceChildren(...wordBoxes(textOf(stops[reached]).words, stops[reached].place));
    },
  };
}
