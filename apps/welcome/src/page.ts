// The welcome page's markup, written into index.html when it is built, so it reads without a script.

import { hostedUrl } from '@torahmap/site';
import { escapeHtml } from '@torahmap/utils';
import { GENESIS_VIEWS, SECTIONS, type Question, type Section } from './questions.ts';

/** The pictures' sizes, in the pixels they are shown at; each file is drawn twice as dense. */
// Any wider, and Genesis has the edge of Exodus beside it.
export const GENESIS_PICTURE = { width: 236, height: 340 };
export const sectionPicture = ({ pictureHeight }: Section) => ({
  width: 600,
  height: pictureHeight,
});

/** A picture's address under the site's root. */
export const pictureFile = (name: string): string => `/welcome/${name}.jpg`;

const picture = (
  name: string,
  { width, height }: { width: number; height: number },
  alt: string,
): string =>
  `<img src="${pictureFile(name)}" width="${width}" height="${height}" alt="${escapeHtml(alt)}" loading="lazy" />`;

// The key's Genesis: its first chapters, one verse picked out in the second and the fifth outlined.
const KEY = { chapters: 13, verse: { chapter: 1, verse: 3 }, chapter: 4 };
const STEP = 12;
const SQUARE = 9;

function key(genesis: readonly number[]): string {
  const chapters = genesis.slice(0, KEY.chapters);
  const width = Math.max(...chapters) * STEP;
  const height = chapters.length * STEP;
  const square = (c: number, v: number, extra = '') =>
    `<rect x="${width - (v + 1) * STEP}" y="${c * STEP}" width="${SQUARE}" height="${SQUARE}"${extra}/>`;
  const squares = chapters.flatMap((verses, c) =>
    Array.from({ length: verses }, (_, v) =>
      square(c, v, c === KEY.verse.chapter && v === KEY.verse.verse ? ' class="verse"' : ''),
    ),
  );
  const row = chapters[KEY.chapter] * STEP;
  return `<svg viewBox="-4 -4 ${width + 14} ${height + 5}" aria-hidden="true">
    ${squares.join('')}
    <rect class="chapter" x="${width - row - 2.5}" y="${KEY.chapter * STEP - 2.5}" width="${row + 2}" height="${SQUARE + 5}"/>
    <rect class="book" x="${width + 5}" y="0" width="3" height="${height - 3}"/>
  </svg>`;
}

const question = ({ id, ask, page, query }: Question, live: boolean): string =>
  `<li><a href="${escapeHtml(hostedUrl(page, query, live))}" data-question="${id}">${escapeHtml(ask)}</a></li>`;

const section = (s: Section, live: boolean): string =>
  `<section class="text">
    ${picture(s.id, sectionPicture(s), s.alt)}
    <div>
      <h3>${s.name} <span lang="he">${s.hebrew}</span></h3>
      <p>${s.squares}</p>
      <ul>${s.questions.map((q) => question(q, live)).join('')}</ul>
    </div>
  </section>`;

/** The page's body. `genesis` is how many verses each chapter of Genesis has. */
export function welcomeHtml(live: boolean, genesis: readonly number[]): string {
  return `<header>
    <div>
      <h1><span lang="he">מפת התנ״ך</span> Torahmap</h1>
      <p class="lead">A map of the Tanakh, the Talmud and the prayers. Every verse has a place of its own, and it never moves.</p>
      <p>Ask a question, and the verses that answer it light up, across the whole text at once. Tap a square to read it.</p>
    </div>
    <figure class="key">
      ${key(genesis)}
      <figcaption>
        <span class="verse">one square, one verse</span>
        <span class="chapter">one row, one chapter</span>
        <span class="book">the whole block, one book</span>
      </figcaption>
    </figure>
  </header>
  <main>
    <h2>The same verses, asked different questions</h2>
    <div class="genesis">
      ${GENESIS_VIEWS.map(
        ({ id, caption }) =>
          `<figure>${picture(`genesis-${id}`, GENESIS_PICTURE, '')}<figcaption>${caption}</figcaption></figure>`,
      ).join('')}
    </div>
    <h2 class="ask">What are you curious about?</h2>
    ${SECTIONS.map((s) => section(s, live)).join('')}
  </main>
  <footer>By <a href="https://danyelfisher.info">Danyel Fisher</a></footer>`;
}
