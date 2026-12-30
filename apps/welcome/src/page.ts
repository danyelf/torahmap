// The welcome page's markup, written into index.html when it is built, so it reads without a script.

import { TERM_PALETTE } from '@torahmap/kit/picks/palette.ts';
import { hostedUrl } from '@torahmap/site';
import { colorToCss, escapeHtml } from '@torahmap/utils';
import { FATHERS, FATHERS_HEBREW, SECTIONS, type Question, type Section } from './questions.ts';

/** Genesis with FATHERS showing, at the size it is shown; the file is drawn twice as dense. */
export const GENESIS_PICTURE = { file: '/welcome/genesis.jpg', width: 420, height: 605 };
/** The box round the first verse. */
export const VERSE_COLOR = '#ffffff';

/** A name in the color search gives it in FATHERS, by its place in the palette. */
const named = (name: string, place: number) =>
  `<b style="color:${colorToCss(TERM_PALETTE[place])}">${name}</b>`;

const question = ({ id, ask, page, query }: Question, live: boolean): string =>
  `<a href="${escapeHtml(hostedUrl(page, query, live))}" data-question="${id}">${escapeHtml(ask)}</a>`;

const section = ({ name, questions }: Section, live: boolean): string =>
  `<section>
      <h3>${name}</h3>
      <ul>${questions.map((q) => `<li>${question(q, live)}</li>`).join('')}</ul>
    </section>`;

/** The page's body. */
export function welcomeHtml(live: boolean): string {
  const { file, width, height } = GENESIS_PICTURE;
  return `<header>
    <h1>Torahmap</h1>
    <p class="lead">A visual concordance of the Tanakh, the Talmud and the prayers.</p>
  </header>
  <main>
    <div class="genesis">
      <blockquote style="border-color:${VERSE_COLOR}">
        <p lang="he" dir="rtl">בְּרֵאשִׁית בָּרָא אֱלֹהִים</p>
        <p>In the beginning God created…</p>
      </blockquote>
      <img src="${file}" width="${width}" height="${height}" alt="Genesis, a row of squares for each chapter. The first square has a white box round it." />
      <div class="words">
        <p>The white box marks that verse. The rest of its chapter runs to its left, the next chapter starts on the row below, and so on to the end of Genesis.</p>
        <p>Look up a word, as in any concordance, and every verse that uses it lights up. Here ${named('Abraham', 0)} is red, starting where God changes his name from Abram; ${named('Isaac', 1)} is purple and ${named('Jacob', 2)} is yellow. ${question(FATHERS, live)}</p>
        <p>You can search in Hebrew too: ${question(FATHERS_HEBREW, live)}</p>
        <p>An overlay colors the verses another way, such as by how long they are or how often the Talmud cites them. The verses never move, so you can compare one overlay with the next.</p>
      </div>
    </div>
    <h2>Places to start</h2>
    <div class="texts">
    ${SECTIONS.map((s) => section(s, live)).join('')}
    </div>
  </main>
  <footer>By <a href="https://danyelfisher.info">Danyel Fisher</a></footer>`;
}
