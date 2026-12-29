import { expect, type Page } from '@playwright/test';
import type { Chrome } from './check.ts';
import { openFirstTerm, showSearchPanel, viaMenu } from '../browser/page.ts';
import { hoverIn, mapPart, openDayList } from './page.ts';
import { stopAt } from './siddur.ts';
import { CITING, SEARCHED } from './visTexts.ts';
import { GO_TO_BOX_ID } from '../../packages/shell/src/goToBox.ts';
import { HOVER_REST_MS } from '../../packages/shell/src/restingHover.ts';
import { DAYS } from '../../apps/liturgy/src/days.ts';

const GO_TO_BOX = `#${GO_TO_BOX_ID}`;

export interface State {
  name: string;
  link: string;
  then?: (page: Page) => Promise<void>;
  /** Opens as a returning reader, so an empty link skips the story. */
  returning?: boolean;
  /** Elements that must show in full, so a selector that stops matching fails rather than measuring nothing. */
  shown?: string[];
  /** Checked on the laptop besides, whose lower screen leaves this state little room. */
  laptopToo?: boolean;
}

// The frame (index.html, packages/shell/src/styles/frame.css). The menu and the ☰ are left
// out of `fixed`: on a desktop both sit over the column by design. Links in the
// story's prose and in the credits are running text, which touch-size rules
// exempt.
export const CHROME: Chrome = {
  fixed: '#panel, #map-legend, #zoom-controls, #popup.visible, #player, .landscape-hint',
  map: '#canvas',
  panel: '#panel',
  interactive:
    '#panel button:not(.place-list button), #panel select, #panel input, ' +
    '#panel a:not(.story-stop a):not(.credits-list a):not(.byline a), ' +
    '#menu-toggle, #menu button, #map-legend button, ' +
    '#popup button, #popup a, #zoom-controls button, #player button, #player input, #player a, .landscape-hint button',
  text:
    '.map-legend-summary, .menu-title, .menu-item, .column-title, .panel-title, #panel label, ' +
    '.story-card-place, #popup .ref-text, .goto-ref, .goto-none, .goto-completion, .goto-example, ' +
    '.player-caption, .player-caption span, .player-speed, .landscape-hint',
};

/** Opens Go to through the ☰, types `typed` there, and takes the offer with Enter if `take`. */
export async function goTo(page: Page, typed = '', take = false): Promise<void> {
  await viaMenu(page, 'goto');
  if (!typed) return;
  await page.locator(GO_TO_BOX).fill(typed);
  // An offer grows when the text it quotes arrives.
  await page.locator('.goto-quote:not(:empty), .goto-none, .goto-completion').first().waitFor();
  if (take) await page.locator(GO_TO_BOX).press('Enter');
}

const stop = (id: string): string => `.story-stop[data-stop-id="${id}"] .story-text`;

export const ABRAHAM = encodeURIComponent('אברם,אברהם');

const BOTH_ROWS = ['search', 'overlay'].flatMap((panel) => [
  `.map-legend-row[data-panel="${panel}"]`,
  `.map-legend-row[data-panel="${panel}"] .map-legend-close`,
]);

export const STATES: State[] = [
  { name: 'story-opening', link: 'story=tour&stop=intro', shown: [stop('intro')] },
  {
    name: 'story-stop-with-verse',
    link: 'story=tour&stop=abraham_call',
    shown: ['#map-legend', stop('abraham_call')],
  },
  {
    name: 'goto-panel',
    link: '',
    returning: true,
    then: (page) => goTo(page),
    shown: [GO_TO_BOX, '.goto-example'],
  },
  {
    name: 'goto-completing',
    link: '',
    returning: true,
    then: (page) => goTo(page, 'שמ'),
    shown: [GO_TO_BOX, '.goto-completion'],
  },
  {
    name: 'goto-completing-word',
    link: '',
    returning: true,
    then: (page) => goTo(page, 'Sam'),
    shown: [GO_TO_BOX, '.goto-completion'],
  },
  {
    name: 'goto-offer',
    link: '',
    returning: true,
    then: (page) => goTo(page, '1 Sam 3:17'),
    shown: [GO_TO_BOX, '.goto-offer'],
  },
  {
    name: 'goto-hebrew-offer',
    link: '',
    returning: true,
    then: (page) => goTo(page, 'שמואל א ג:יז'),
    shown: [GO_TO_BOX, '.goto-offer'],
  },
  {
    name: 'goto-not-found',
    link: '',
    returning: true,
    then: (page) => goTo(page, 'Genesis 51'),
    shown: [GO_TO_BOX, '.goto-none'],
  },
  {
    name: 'goto-chapter-taken',
    link: '',
    returning: true,
    then: (page) => goTo(page, 'Isaiah 40', true),
    shown: ['#popup.visible'],
  },
  {
    name: 'story-menu-down',
    link: 'story=tour&stop=abraham_call',
    then: (page) => page.locator('#menu-toggle').click(),
    shown: ['#menu', '.menu-item[data-action="share"]', '#map-legend'],
  },
  { name: 'explore-link', link: 'overlay=references', shown: ['#map-legend'] },
  {
    name: 'overlay-none',
    link: '',
    returning: true,
    shown: ['#overlay-select', '[data-start="search"]'],
  },
  {
    // A link that only moves the camera shows nothing either.
    name: 'overlay-none-camera-link',
    link: 'zoom=0.32&x=1693.1&y=838.7',
    shown: ['#overlay-select', '[data-start="search"]'],
  },
  {
    name: 'overlay-none-trop',
    link: '',
    returning: true,
    then: async (page) => {
      await page.locator('[data-start="overlay"][data-id="trop"]').click();
      await expect(page).toHaveURL(/overlay=trop/);
      // Left where it clicked, the pointer is over the trop chart that replaced
      // the button, and the map previews the mark under it.
      await page.locator('#overlay-description').hover();
    },
    shown: ['#overlay-select', '#map-legend'],
  },
  {
    name: 'story-closed',
    link: 'story=tour&stop=intro',
    then: (page) => page.keyboard.press('Escape'),
    shown: ['#menu-toggle'],
  },
  {
    name: 'explore-panel-closed',
    link: 'overlay=references',
    then: (page) => page.keyboard.press('Escape'),
    shown: ['#menu-toggle', '#map-legend'],
  },
  {
    name: 'explore-menu-down',
    laptopToo: true,
    link: 'overlay=references',
    then: (page) => page.locator('#menu-toggle').click(),
    shown: ['#menu', '.menu-item[data-action="share"]', '#map-legend'],
  },
  {
    name: 'explore-link-copied',
    link: 'overlay=references',
    then: async (page) => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      // Freezes the menu's 1500ms auto-close so it can never fire mid-screenshot.
      await page.clock.install();
      // Ahead of now: the page's clock may already be past the time read here, and it cannot go back.
      await page.clock.pauseAt(Date.now() + 10_000);
      await page.locator('#menu-toggle').click();
      await page.locator('.menu-item[data-action="share"]:visible').click();
      await page
        .locator('.menu-item[data-action="share"]:visible', { hasText: 'Link copied' })
        .waitFor();
    },
    shown: ['#menu', '.menu-item[data-action="share"]'],
  },
  {
    name: 'explore-overlay-open',
    link: 'overlay=references',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select', '#map-legend'],
  },
  {
    name: 'explore-commentator',
    link: 'overlay=references&category=Ibn+Ezra',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select', '#category-select', '#map-legend'],
  },
  {
    name: 'explore-quoting-commentary',
    link: 'overlay=references&category=Quoting+Commentary',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('#overlay-legend').scrollIntoViewIfNeeded();
    },
    shown: ['#category-select', '#overlay-legend .legend-caption'],
  },
  {
    // Ramban only cites this verse, from his commentary on Deuteronomy.
    name: 'explore-commentator-cites-pinned',
    link: 'overlay=references&category=Ramban&zoom=1.6&verse=II.Chronicles.32.31',
    shown: ['#popup', '#map-legend'],
  },
  {
    // Ibn Ezra cites this verse in his comments on Exodus 2:2 and 18:3.
    name: 'explore-commentator-sources-pinned',
    link: 'overlay=references&category=Ibn%20Ezra&zoom=0.5&verse=I.Samuel.1.20',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#popup', '#map-legend'],
  },
  {
    // The verses Ibn Ezra cites in his comment on this one.
    name: 'explore-commentator-cites-here-pinned',
    link: 'overlay=references&category=Ibn%20Ezra&zoom=0.5&verse=Exodus.2.2',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#popup', '#map-legend'],
  },
  {
    // Ibn Ezra cites this verse in his comment on Leviticus 16:8, which cites ten other verses.
    name: 'explore-commentator-busy-comment-pinned',
    link: 'overlay=references&category=Ibn%20Ezra&zoom=1.3&verse=Leviticus.14.4',
    shown: ['#popup', '#map-legend'],
  },
  {
    // Ibn Ezra cites this verse only in his comment on Numbers 7:53, in the same chapter.
    name: 'explore-commentator-same-chapter-pinned',
    link: 'overlay=references&category=Ibn%20Ezra&zoom=1&verse=Numbers.7.88',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#popup', '#map-legend'],
  },
  {
    // Radak cites this verse only in his comment on the verse next door.
    name: 'explore-commentator-next-door-pinned',
    link: 'overlay=references&category=Radak&zoom=4.95&verse=Genesis.27.28',
    shown: ['#popup', '#map-legend'],
  },
  {
    name: 'explore-haftarah',
    link: 'overlay=haftarah',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select'],
  },
  {
    // A pinned reading's card, with links to its Torah portion and its haftarah.
    name: 'explore-haftarah-reading',
    link: 'overlay=haftarah&reading=Vayeshev',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('.haftarah-card').scrollIntoViewIfNeeded();
    },
    shown: ['.haftarah-card'],
  },
  {
    // Stepping the pin to the next verse moves the card to that verse's reading.
    name: 'explore-haftarah-pin-follows',
    link: 'overlay=haftarah&reading=Vayeshev&verse=Genesis.1.1',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.keyboard.press('ArrowLeft');
      await expect(page.locator('.haftarah-card-title')).toContainText('Bereshit');
    },
    shown: ['#popup'],
  },
  {
    // A verse in both Tzav's haftarah and Tisha B'Av's, so both are lit.
    name: 'explore-haftarah-verse-both',
    link: 'overlay=haftarah&zoom=1.6&verse=Jeremiah.9.22',
    shown: ['#popup', '#map-legend'],
  },
  {
    // A verse in Tisha B'Av's haftarah alone, next to one in both.
    name: 'explore-haftarah-verse-one',
    link: 'overlay=haftarah&zoom=1.6&verse=Jeremiah.9.21',
    shown: ['#popup', '#map-legend'],
  },
  {
    // A verse in Tzav's haftarah alone, the other reading of the shared verse.
    name: 'explore-haftarah-verse-other',
    link: 'overlay=haftarah&zoom=1.6&verse=Jeremiah.7.21',
    shown: ['#popup', '#map-legend'],
  },
  {
    // A verse in a special Shabbat's haftarah (Zakhor).
    name: 'explore-haftarah-verse-special-shabbat',
    link: 'overlay=haftarah&zoom=1.6&verse=I.Samuel.15.19',
    shown: ['#popup', '#map-legend'],
  },
  {
    name: 'explore-trop-legend',
    link: 'overlay=trop&trop=shalshelet',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('#overlay-legend').scrollIntoViewIfNeeded();
    },
    shown: ['#overlay-legend'],
  },
  {
    name: 'explore-trop',
    link: 'overlay=trop&trop=tipcha',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select'],
  },
  {
    name: 'explore-trop-poetic',
    // Centered on Psalms, so the poetic mark lights verses in view.
    link: 'overlay=trop&trop=tarcha&tab=poetic&zoom=0.8&x=2900&y=1420',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select'],
  },
  {
    name: 'explore-echoes',
    link: 'overlay=echoes',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select'],
  },
  {
    // Numbers 7 repeats one offering every six verses; the pointer is on verse 37.
    name: 'explore-echoes-hover',
    link: 'overlay=echoes&zoom=1.4&x=2283&y=67',
    then: async (page) => {
      const canvas = (await page.locator('#canvas').boundingBox())!;
      await page.mouse.move(canvas.x + canvas.width / 2 - 134, canvas.y + canvas.height / 2);
    },
    shown: ['#map-legend'],
  },
  {
    // Clear of the pointer, the popup goes up under the legend.
    name: 'explore-hover-low-left',
    link: `search=${ABRAHAM}&zoom=0.6&x=1263&y=649`,
    then: async (page) => {
      await hoverIn(page, await mapPart(page, 0, 0.5, 0.5, 1));
    },
    shown: ['#popup', '#map-legend'],
  },
  {
    // A parallel verse in the panel travels to it and pins it, its own parallels next.
    name: 'explore-echoes-parallel-link',
    link: 'overlay=echoes&zoom=0.8&x=2304&y=11&verse=Numbers.1.29',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('.place-list button:not(.parallel-source)').first().click();
      await expect(page.locator('#popup')).toContainText('Numbers 2:6');
    },
    shown: ['#popup', '#map-legend'],
  },
  {
    // The phrase the verse shares is marked in both languages.
    name: 'explore-echoes-english',
    link: 'overlay=echoes&verse=Exodus.6.10',
    shown: ['#popup', '#map-legend'],
  },
  {
    name: 'explore-echoes-legend',
    link: 'overlay=echoes',
    shown: ['#map-legend'],
  },
  {
    // The whole Tanakh at once: each verse in the color of its farthest echo.
    name: 'explore-echoes-zoomed-out',
    link: 'overlay=echoes&zoom=0.1',
    shown: ['#map-legend'],
  },
  {
    // The slider at eight words: only the long shared passages remain.
    name: 'explore-echoes-long-phrase',
    link: 'overlay=echoes&words=8&zoom=0.1',
    shown: ['#map-legend'],
  },
  {
    // 2 Kings 22:1 is retold in 1 Kings 15:10 and 2 Chronicles 34:1.
    name: 'explore-echoes-pinned',
    link: 'overlay=echoes&zoom=0.1&verse=II.Kings.22.1',
    shown: ['#popup', '#map-legend'],
  },
  {
    // I Kings 8:17 with the parallels list showing it in its place among them.
    name: 'explore-echoes-source-listed',
    link: 'overlay=echoes&zoom=0.3&verse=I.Kings.8.17',
    shown: ['#popup', '#map-legend'],
  },
  {
    // I Samuel 31:1 pinned, the pointer away: other verses with echoes fade rather than go gray.
    name: 'explore-echoes-pinned-close',
    link: 'overlay=echoes&zoom=0.86&verse=I.Samuel.31.1',
    shown: ['#popup', '#map-legend'],
  },
  {
    // The same view with the pointer on another verse that has echoes: the pinned verse keeps the focus.
    name: 'explore-echoes-pinned-hover',
    link: 'overlay=echoes&zoom=0.86&verse=I.Samuel.31.1',
    then: async (page) => {
      const canvas = (await page.locator('#canvas').boundingBox())!;
      await page.mouse.move(canvas.x + canvas.width / 2 - 136, canvas.y + canvas.height / 2 - 210);
    },
    shown: ['#popup', '#map-legend'],
  },
  {
    // Kings: most echoes lie in the same book or the same section.
    name: 'explore-echoes-kings-pinned',
    link: 'overlay=echoes&zoom=0.6&verse=I.Kings.16.27',
    shown: ['#popup', '#map-legend'],
  },
  {
    // Leviticus 7:38 ends its chapter: no lines grow from 8:1, a stock line after its echoes.
    name: 'explore-echoes-chapter-end',
    link: 'overlay=echoes&zoom=0.6&verse=Leviticus.7.38',
    shown: ['#popup', '#map-legend'],
  },
  {
    // Isaiah 2:4 pinned: Isaiah 2:3 and Micah 4:2, a parallel two verses long, still grow.
    name: 'explore-echoes-two-verse-parallel',
    link: 'overlay=echoes&zoom=0.6&verse=Isaiah.2.4',
    shown: ['#popup', '#map-legend'],
  },
  {
    // I Kings 22:42 pinned, the pointer on II Kings 12:2 in the list: the popup shows the two.
    name: 'explore-echoes-compare-hover',
    link: 'overlay=echoes&zoom=1.2&verse=I.Kings.22.42',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('.place-rows button', { hasText: 'II Kings 12:2' }).hover();
      await expect(page.locator('#popup .compared-hebrew')).toBeVisible();
    },
    shown: ['#popup', '#map-legend'],
  },
  {
    // The same pair held by a click, the pointer away: the popup offers to go there or let go.
    name: 'explore-echoes-compare-held',
    link: 'overlay=echoes&zoom=1.2&verse=I.Kings.22.42',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('.place-rows button', { hasText: 'II Kings 12:2' }).click();
      await page.locator('#overlay-select').hover();
      await expect(page.locator('#popup .compared-actions')).toBeVisible();
    },
    shown: ['#popup', '#map-legend'],
  },
  {
    // Pinned, a verse keeps its reading and haftarah lit.
    name: 'explore-haftarah-pinned',
    link: 'overlay=haftarah&verse=Genesis.1.1',
    shown: ['#popup', '#map-legend'],
  },
  {
    name: 'explore-liturgy',
    link: 'overlay=liturgy',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select', '#map-legend'],
  },
  {
    // Quoted on every day, the longest popup line.
    name: 'explore-liturgy-pinned',
    link: 'overlay=liturgy&verse=Exodus.3.6&zoom=2.5',
    shown: ['#popup', '#map-legend'],
  },
  {
    name: 'explore-liturgy-menu',
    link: 'overlay=liturgy&verse=Psalms.92.2&zoom=2.5',
    then: (page) => page.locator('#popup .overlay-info a[aria-haspopup]').click(),
    shown: ['#popup', '.popover', '.popover-choice:last-child'],
  },
  {
    // Cited in several tractates, some more than once.
    name: 'explore-talmud-pinned',
    link: 'overlay=talmud&verse=Leviticus.19.18&zoom=2.5',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select', '#map-legend', '.citation-row:first-child a'],
  },
  {
    name: 'explore-talmud-popup',
    link: 'overlay=talmud&verse=Leviticus.19.18&zoom=2.5',
    shown: ['#popup', '#map-legend'],
  },
  {
    name: 'explore-sefaria-liturgy',
    link: 'overlay=references&category=Liturgy',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select', '#category-select', '#map-legend'],
  },
  {
    name: 'explore-text-dating',
    link: 'overlay=text-dating',
    shown: ['#map-legend'],
  },
  {
    // The whole map, where a passage of another era must be seen from afar.
    name: 'explore-text-dating-whole',
    link: 'overlay=text-dating&zoom=0.15',
    shown: ['#map-legend'],
  },
  {
    // Isaiah 40 begins the exilic part of Isaiah; the pinned popup links the note's source.
    name: 'explore-text-dating-pinned',
    link: 'overlay=text-dating&verse=Isaiah.40.1',
    shown: ['#popup', '#map-legend'],
  },
  // A rare mark lights a few dozen verses, which must show with the whole map in view.
  {
    name: 'explore-trop-rare',
    link: 'overlay=trop&trop=shalshelet&zoom=0.1',
    shown: ['#map-legend'],
  },
  {
    name: 'explore-search',
    link: `search=${encodeURIComponent('אברהם')}`,
    then: async (page) => {
      await viaMenu(page, 'search');
      await openFirstTerm(page);
    },
    shown: ['#search-input', '#search-clear-all'],
  },
  {
    name: 'explore-search-place',
    link: 'search=Exodus',
    then: async (page) => {
      await viaMenu(page, 'search');
      await openFirstTerm(page);
    },
    shown: ['#search-input', '.search-place'],
  },
  {
    // The word names two books and is in the text too.
    name: 'explore-search-place-and-hits',
    link: 'search=Samuel',
    then: async (page) => {
      await viaMenu(page, 'search');
      await openFirstTerm(page);
    },
    shown: ['#search-input', '.search-place'],
  },
  {
    name: 'explore-search-place-taken',
    link: 'search=exodus 27',
    then: async (page) => {
      await viaMenu(page, 'search');
      await page.locator('.search-place').click();
    },
    shown: ['.search-place', '#popup.visible'],
  },
  {
    // The second word is narrowed to one of its two meanings.
    name: 'explore-search-narrowed',
    link: `search=${encodeURIComponent('אברהם,אלהיך')}&m=${encodeURIComponent(',>LHJM/@heb')}`,
    shown: ['#map-legend'],
  },
  {
    // Every word folded to one line, as a link opens them.
    name: 'explore-search-folded',
    link: `search=${encodeURIComponent('אברהם,אלהיך')}`,
    then: (page) => viaMenu(page, 'search'),
    shown: ['.term-summary', '#search-clear-all'],
  },
  {
    // A phrase matched by meanings, word by word: every spelling of תולדות.
    name: 'explore-search-phrase',
    link: `search=${encodeURIComponent('אלה תולדות')}`,
    then: async (page) => {
      await viaMenu(page, 'search');
      await openFirstTerm(page);
    },
    shown: ['#search-input', '#search-clear-all'],
  },
  {
    // The other words of ממלכה's root, listed under it.
    name: 'explore-search-related',
    link: `search=${encodeURIComponent('ממלכה')}`,
    then: async (page) => {
      await viaMenu(page, 'search');
      await openFirstTerm(page);
      await page.locator('.related-toggle').click();
    },
    shown: ['.related-list'],
  },
  {
    // One of them added as a term of its own.
    name: 'explore-search-related-added',
    laptopToo: true,
    link: `search=${encodeURIComponent('ממלכה')}`,
    then: async (page) => {
      await viaMenu(page, 'search');
      await openFirstTerm(page);
      await page.locator('.related-toggle').click();
      await page.locator('.related-row', { hasText: 'king' }).first().locator('button').click();
    },
    shown: ['.related-list', '#map-legend'],
  },
  {
    // A substring phrase marked across the paseq between its words.
    name: 'explore-search-substring-paseq',
    link: `search=${encodeURIComponent('אלה תלדות')}&mode=s&verse=Genesis.37.2&zoom=1.6`,
    shown: ['#popup'],
  },
  {
    // Verses hit by both terms are dots as big as their grown squares.
    name: 'explore-search-two-terms-dots',
    link: `search=${encodeURIComponent('אהרן,פרעה')}&zoom=0.9&x=2880&y=330`,
    shown: ['#map-legend'],
  },
  {
    name: 'explore-search-and-overlay',
    link: `search=${ABRAHAM}&overlay=haftarah`,
    shown: BOTH_ROWS,
  },
  {
    name: 'explore-search-overlay-switched',
    link: `search=${ABRAHAM}&overlay=haftarah`,
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('#overlay-select').selectOption('references');
    },
    shown: ['#overlay-select', ...BOTH_ROWS],
  },
  {
    name: 'explore-search-and-overlay-pinned',
    link: `search=${ABRAHAM}&overlay=references&verse=Genesis.17.5`,
    shown: ['#popup', ...BOTH_ROWS],
  },
  {
    // A search for the divine name, beside a verse whose English sets it in small caps.
    name: 'explore-search-divine-name-pinned',
    link: `search=${encodeURIComponent('יהוה')}&verse=Genesis.12.1`,
    shown: ['#popup', '#map-legend'],
  },
  {
    // An English word, and dimmer the one אדם of the verse's two that it translates.
    name: 'explore-search-english-pinned',
    link: 'search=Adam&verse=Genesis.5.1',
    shown: ['#popup', '#map-legend'],
  },
  {
    name: 'explore-verse-pinned',
    link: 'overlay=references&verse=Genesis.12.1',
    shown: ['#popup', '#map-legend'],
  },
  {
    // A word read as two, so the menu offers two meanings and is at its tallest.
    // Which word a click is on arrives after the map does; clicked before it,
    // the menu offers only the exact search, so it is clicked until it is not.
    name: 'explore-word-menu',
    link: 'overlay=references&verse=Genesis.30.11',
    then: async (page) => {
      const word = page.locator('#popup .popup-word', { hasText: 'בגד' });
      await expect(async () => {
        // A press outside the menu closes it; the click opens it again.
        await word.click();
        await expect(page.locator('.popover-choice').nth(1)).toBeVisible({ timeout: 500 });
      }).toPass();
    },
    shown: ['.word-menu'],
  },
  {
    // The same menu reached from the keyboard: Tab to the verse, ← to the word, Enter.
    name: 'explore-word-menu-keyboard',
    link: 'overlay=commentary&verse=Genesis.30.11',
    then: async (page) => {
      await page.locator('#popup .popup-word').first().focus();
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      await expect(page.locator('#popup .popup-word', { hasText: 'בגד' })).toBeFocused();
      await expect(async () => {
        // Escape closes a menu opened before the word was known, and Enter opens it again.
        if (await page.locator('.word-menu').count()) await page.keyboard.press('Escape');
        await page.keyboard.press('Enter');
        await expect(page.locator('.popover-choice').nth(1)).toBeVisible({ timeout: 500 });
      }).toPass();
    },
    shown: ['.word-menu', '#popup'],
  },
  {
    // ↓ from the search box into the hits, then down two more, each pinned in turn.
    name: 'explore-search-keyboard',
    link: `search=${ABRAHAM}`,
    then: async (page) => {
      await viaMenu(page, 'search');
      await openFirstTerm(page);
      await page.locator('#search-input').press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      await expect(page.locator('.search-result').nth(2)).toBeFocused();
    },
    shown: ['#popup'],
  },
  {
    name: 'stories-panel',
    link: 'overlay=references',
    then: (page) => viaMenu(page, 'stories'),
    shown: ['.story-card[data-story="tour"]'],
  },
  {
    // On a phone the sheet holds about one card; the rest scroll into it.
    name: 'stories-panel-scrolled',
    link: 'overlay=references',
    then: async (page) => {
      await viaMenu(page, 'stories');
      await page.locator('.story-card[data-story="sample"]').scrollIntoViewIfNeeded();
    },
    shown: ['.story-card[data-story="sample"]'],
  },
  { name: 'story-sample', link: 'story=sample&stop=book', shown: [stop('book')] },
  // A story's squares, shown once their files have landed and colored them.
  {
    name: 'story-squares-search',
    laptopToo: true,
    link: 'story=tour&stop=name_in_list_worldwide_three_names',
    shown: [`${stop('name_in_list_worldwide_three_names')} .story-swatch[style*="background"]`],
  },
  {
    name: 'story-squares-strip',
    link: 'story=job&stop=verse_length',
    shown: [`${stop('verse_length')} .story-swatch[style*="background"]`],
  },
  {
    name: 'story-squares-pinned-echoes',
    link: 'story=echoes&stop=days',
    shown: [`${stop('days')} .story-swatch[style*="background"]`],
  },
  {
    // Psalms 14:2 pinned: its lines to Psalms 53 cross verses dimmed around them.
    name: 'story-echoes-psalm-twice',
    link: 'story=echoes&stop=psalm_twice',
    shown: [stop('psalm_twice')],
  },
  {
    name: 'about-panel',
    link: 'overlay=references',
    then: (page) => viaMenu(page, 'about'),
    shown: ['#language-choice'],
  },
  ...Object.entries({ both: 'both', english: 'en' }).map(([name, choice]) => ({
    name: `title-${name}`,
    link: 'zoom=0.3&x=900&y=500',
    returning: true,
    then: async (page: Page) => {
      await viaMenu(page, 'about');
      await page.locator(`#language-choice [data-languages="${choice}"]`).click();
      await page.keyboard.press('Escape');
    },
    shown: ['#map-title'],
  })),
  ...Object.entries({ hebrew: 'he', both: 'both', english: 'en' }).map(([name, choice]) => ({
    name: `languages-${name}`,
    link: 'overlay=references&verse=Genesis.12.1',
    then: async (page: Page) => {
      await viaMenu(page, 'about');
      await page.locator(`#language-choice [data-languages="${choice}"]`).click();
    },
    shown: ['#language-choice', '#popup'],
  })),
];

/** The AI Act's page, at /euaiact/ (euaiact.spec.ts). */
export const ACT_STATES: State[] = [
  { name: 'act-opening', link: '' },
  { name: 'act-article-numbers', link: 'zoom=2&x=300&y=240' },
  {
    name: 'act-amendment-legend',
    link: 'overlay=amendment',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('#overlay-legend').scrollIntoViewIfNeeded();
    },
    shown: ['#overlay-legend'],
  },
  {
    name: 'act-references-legend',
    laptopToo: true,
    link: 'overlay=references&article=6',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('#overlay-legend').scrollIntoViewIfNeeded();
    },
    shown: ['#overlay-legend'],
  },
  { name: 'act-amendment', link: 'overlay=amendment&zoom=0.6', shown: ['#map-legend'] },
  {
    name: 'act-references',
    link: 'overlay=references&article=6&zoom=0.6',
    shown: ['#map-legend'],
  },
  {
    // With no article in the link, Article 6 introduces the view.
    name: 'act-references-intro',
    link: 'overlay=references&zoom=0.6',
    shown: ['#map-legend'],
  },
  {
    // Once the pointer has rested on a square and left the map, nothing is marked.
    name: 'act-references-after-hover',
    link: 'overlay=references&zoom=0.6',
    then: async (page) => {
      await hoverIn(page, await mapPart(page, 0.6, 0.9, 0.3, 0.7));
      await page.waitForTimeout(2 * HOVER_REST_MS);
      await page.locator('#map-legend').hover();
    },
    shown: ['#map-legend'],
  },
  { name: 'act-references-inside', link: 'overlay=references&article=5&zoom=4&x=105&y=203' },
  {
    // Lines into a pinned article stop clear of its box on every side.
    name: 'act-references-pinned',
    link: `overlay=references&article=9&zoom=3.15&at=${encodeURIComponent('9(1)')}`,
  },
  {
    // Stepping the pin into the next article moves the lines and the list to it.
    name: 'act-references-stepped',
    laptopToo: true,
    link: 'overlay=references&article=52&at=52(6)',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.keyboard.press('ArrowRight');
      await expect(page).toHaveURL(/at=53/);
      await page.locator('.place-list:last-child').scrollIntoViewIfNeeded();
    },
    shown: ['.place-list:last-child'],
  },
  { name: 'act-recital-pinned', link: 'at=Recital.12', shown: ['#popup.visible'] },
  { name: 'act-search', link: 'search=deployer&zoom=0.6', shown: ['#map-legend'] },
  {
    name: 'act-search-panel',
    link: `search=${encodeURIComponent('deployer,biometric,risk')}&mode=w,w,s&zoom=0.6`,
    then: (page) => viaMenu(page, 'search'),
    shown: ['.term-summary', '#search-clear-all'],
  },
  {
    name: 'act-goto-panel',
    link: 'zoom=0.6',
    then: (page) => goTo(page),
    shown: [GO_TO_BOX, '.goto-example'],
  },
  {
    name: 'act-goto-completing',
    laptopToo: true,
    link: 'zoom=0.6',
    then: (page) => goTo(page, 'a'),
    shown: [GO_TO_BOX, '.goto-completion'],
  },
  {
    name: 'act-goto-article',
    link: 'zoom=0.6',
    then: (page) => goTo(page, 'Article'),
    shown: [GO_TO_BOX, '.goto-completion'],
  },
  {
    name: 'act-goto-offer',
    link: 'zoom=0.6',
    then: (page) => goTo(page, 'Annex III'),
    shown: [GO_TO_BOX, '.goto-offer'],
  },
  {
    name: 'act-goto-taken',
    link: 'zoom=0.6',
    then: (page) => goTo(page, 'Annex III', true),
    shown: ['#popup.visible'],
  },
  {
    name: 'act-about',
    link: 'zoom=0.6',
    then: (page) => viaMenu(page, 'about'),
    shown: ['#about-panel .about-section:first-of-type .panel-section-heading'],
  },
];

/** The Talmud's page, at /talmud/ (talmud.spec.ts). */
export const TALMUD_STATES: State[] = [
  {
    name: 'talmud-goto-panel',
    link: '',
    then: (page) => goTo(page),
    shown: [GO_TO_BOX, '.goto-example'],
  },
  {
    name: 'talmud-goto-completing',
    link: '',
    then: (page) => goTo(page, 'Ba'),
    shown: [GO_TO_BOX, '.goto-completion'],
  },
  {
    name: 'talmud-goto-offer',
    link: '',
    then: (page) => goTo(page, 'Berakhot 17a'),
    shown: [GO_TO_BOX, '.goto-offer'],
  },
  {
    name: 'talmud-dating-legend',
    link: 'overlay=dating',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select'],
  },
  {
    name: 'talmud-rabbis-legend',
    link: 'overlay=rabbis&rabbis=rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('#overlay-legend').scrollIntoViewIfNeeded();
    },
    shown: ['#overlay-legend'],
  },
  { name: 'talmud-tractates-far', link: 'zoom=0.07&x=3553&y=2164', shown: ['#canvas'] },
  { name: 'talmud-tractates-near', link: 'zoom=0.2&x=3553&y=2164', shown: ['#canvas'] },
  // Hadran lines are rings from zoom 0.7 up, and look like their passages below it.
  { name: 'talmud-hadran-near', link: 'zoom=0.8&x=7560&y=240', shown: ['#canvas'] },
  // On small squares the ring is still hollow, thinner and dimmer.
  { name: 'talmud-hadran-mid', link: 'zoom=1.24&x=7560&y=240', shown: ['#canvas'] },
  { name: 'talmud-hadran-far', link: 'zoom=0.6&x=7560&y=240', shown: ['#canvas'] },
  // A tractate wrapped into columns: even in height, with a perek that runs on marked in the next.
  { name: 'talmud-columns-zevachim', link: 'zoom=1.1&x=7473&y=2355', shown: ['#canvas'] },
  { name: 'talmud-columns-shabbat', link: 'zoom=1.1&x=7394&y=753', shown: ['#canvas'] },
  {
    name: 'talmud-hadran-far-rabbis',
    link: 'overlay=rabbis&rabbis=rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish&zoom=0.6&x=7560&y=240',
    shown: ['#canvas'],
  },
  { name: 'talmud-dating', link: 'overlay=dating', shown: ['#map-legend'] },
  {
    name: 'talmud-dating-pinned',
    link: 'overlay=dating&at=Berakhot.2b.8&zoom=3',
    shown: ['#map-legend', '#popup.visible'],
  },
  {
    name: 'talmud-rabbis',
    link: 'overlay=rabbis&rabbis=rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish',
    shown: ['#map-legend'],
  },
  {
    name: 'talmud-rabbis-pinned',
    link: 'overlay=rabbis&rabbis=rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish&at=Shabbat.71b.3&zoom=3',
    shown: ['#map-legend', '#popup.visible', '.rabbi-name'],
  },
  {
    name: 'talmud-rabbis-panel',
    link: 'overlay=rabbis&rabbis=rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['.pick-input'],
  },
  {
    name: 'talmud-rabbis-typing',
    link: 'overlay=rabbis',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('.pick-input').fill('רב');
    },
    shown: ['.pick-suggestions'],
  },
  {
    name: 'talmud-rabbis-panel-chips-open',
    link: 'overlay=rabbis&rabbis=rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish',
    then: async (page) => {
      await viaMenu(page, 'overlay');
      await page.locator('.pick-quick-link').click();
    },
    shown: ['.pick-quick-link'],
  },
  {
    name: 'talmud-rabbis-and-search',
    link: `search=${encodeURIComponent('תוכחה,לשון הרע')}&overlay=rabbis&rabbis=rabbi-yochanan-b-napacha,rabbi-shimon-b-lakish`,
    shown: ['#map-legend'],
  },
  {
    name: 'talmud-goto-not-found',
    link: '',
    then: (page) => goTo(page, 'Berakhot 99a'),
    shown: [GO_TO_BOX, '.goto-none'],
  },
];

// Hodu, the longest line, at its fifth place.
const HODU = `at=${stopAt('Psalms.40.12')}`;

/** The link to the liturgy map comes after the map is drawn, with a file of its own. */
const siddurLink = (page: Page) => page.locator('.caption-siddur').waitFor();

/** The siddur's page, at /siddur/ (siddur.spec.ts). */
export const SIDDUR_STATES: State[] = [
  { name: 'siddur', link: '', shown: ['#zoom-controls', '#player'] },
  {
    name: 'siddur-hodu',
    link: HODU,
    then: siddurLink,
    shown: ['.caption-verse', '.caption-siddur'],
  },
  {
    name: 'siddur-zoomed',
    link: HODU,
    async then(page) {
      for (let i = 0; i < 3; i++) await page.locator('#zoom-in').click();
      await siddurLink(page);
    },
    shown: ['#zoom-reset', '.caption-verse'],
  },
  {
    name: 'siddur-phone-landscape',
    link: HODU,
    async then(page) {
      await page.setViewportSize({ width: 844, height: 390 });
      await siddurLink(page);
    },
    shown: [
      '#zoom-controls',
      '.caption-verse',
      '.caption-siddur',
      '.caption-words b:first-of-type',
    ],
  },
  {
    name: 'siddur-phone-upright',
    link: HODU,
    async then(page) {
      await page.setViewportSize({ width: 390, height: 844 });
      await siddurLink(page);
    },
    shown: [
      '.landscape-hint button',
      '.caption-verse',
      '.caption-siddur',
      '.caption-words b:first-of-type',
    ],
  },
];

/** The VIS map's page, at /ieeevis/ (ieeevis.spec.ts). */
export const IEEEVIS_STATES: State[] = [
  { name: 'vis-default', link: '', shown: ['#map-legend'] },
  {
    name: 'vis-about',
    link: '',
    then: (page) => viaMenu(page, 'about'),
    shown: ['#about-panel .about-section:first-of-type .panel-section-heading'],
  },
  { name: 'vis-sections', link: 'overlay=sections', shown: ['#map-legend'] },
  { name: 'vis-session-wrap', link: 'at=38.0&zoom=2', shown: ['#popup.visible'] },
  {
    name: 'vis-kinds-legend',
    link: 'overlay=kinds',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select'],
  },
  {
    name: 'vis-sections-legend',
    link: 'overlay=sections',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['#overlay-select'],
  },
  { name: 'vis-long-paper', link: 'at=394.0&zoom=1.5', shown: ['#popup.visible'] },
  { name: 'vis-references-popup', link: 'at=1.12&zoom=4', shown: ['#popup.visible'] },
  {
    name: 'vis-authors',
    link: 'overlay=authors&authors=Bei Wang,Chaoli Wang',
    shown: ['#map-legend'],
  },
  {
    name: 'vis-authors-panel',
    link: 'overlay=authors&authors=Bei Wang,Chaoli Wang',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['.pick-input', '.pick-picked-row'],
  },
  {
    name: 'vis-keywords',
    link: 'overlay=keywords&keywords=visual analytics,Uncertainty visualization',
    shown: ['#map-legend'],
  },
  {
    name: 'vis-keywords-panel',
    link: 'overlay=keywords&keywords=visual analytics,Uncertainty visualization',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['.pick-input'],
  },
  {
    name: 'vis-cited-people',
    link: 'overlay=citations&people=Tamara Munzner,Jeffrey Heer',
    shown: ['#map-legend'],
  },
  {
    name: 'vis-cited-people-panel',
    link: 'overlay=citations&people=Tamara Munzner,Jeffrey Heer',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['.pick-input'],
  },
  {
    name: 'vis-cited-people-popup',
    link: `overlay=citations&people=Dominik Moritz&at=${CITING.id}&zoom=2`,
    shown: ['#popup.visible'],
  },
  {
    name: 'vis-cited-works',
    link: 'overlay=citations&cite=works&works=460',
    shown: ['#map-legend'],
  },
  {
    name: 'vis-cited-works-panel',
    link: 'overlay=citations&cite=works&works=460',
    then: (page) => viaMenu(page, 'overlay'),
    shown: ['.pick-input'],
  },
  {
    name: 'vis-search-and-keywords',
    link: `search=${SEARCHED}&overlay=keywords&keywords=visual analytics,Uncertainty visualization`,
    shown: ['#map-legend'],
  },
];

/** The liturgy map's page, at /liturgy/ (liturgy.spec.ts). */
export const LITURGY_STATES: State[] = [
  { name: 'liturgy-default', link: 'day=weekday', returning: true, shown: ['.day-button'] },
  ...DAYS.slice(1).map(({ slug }) => ({
    name: `liturgy-${slug}`,
    link: `day=${slug}`,
    returning: true,
    shown: ['.day-button'],
  })),
  {
    name: 'liturgy-repeats',
    link: 'day=weekday&overlay=repeats',
    returning: true,
    shown: ['#map-legend'],
  },
  {
    name: 'liturgy-sources',
    link: 'day=weekday&overlay=sources',
    returning: true,
    shown: ['#map-legend'],
  },
  {
    name: 'liturgy-animated',
    link: 'day=shabbat&overlay=sources&at=shacharit.525&zoom=2.5',
    then: (page) => page.locator('#popup .overlay-info a').waitFor(),
    shown: ['#popup.visible', '#popup .overlay-info a'],
  },
  {
    name: 'liturgy-days',
    link: 'day=yom-kippur&overlay=days',
    returning: true,
    shown: ['#map-legend'],
  },
  {
    name: 'liturgy-days-weekday',
    link: 'day=weekday&overlay=days',
    returning: true,
    shown: ['#map-legend'],
  },
  {
    name: 'liturgy-days-popup',
    link: 'day=weekday&overlay=days&at=shacharit.604&zoom=3',
    shown: ['#popup.visible'],
  },
  {
    name: 'liturgy-popup',
    link: 'day=weekday&at=maariv.3&zoom=3',
    shown: ['#popup.visible'],
  },
  {
    name: 'liturgy-daily-psalm',
    link: 'day=weekday&at=shacharit.921&zoom=2.5',
    shown: ['#popup.visible'],
  },
  {
    name: 'liturgy-on-shabbat',
    link: 'day=yom-tov&at=musaf.457&zoom=2.5',
    shown: ['#popup.visible'],
  },
  {
    name: 'liturgy-piyut',
    link: 'day=yom-kippur&at=musaf.1500&zoom=2.5',
    then: (page) => page.locator('#popup .close-btn').click(),
  },
  { name: 'liturgy-quote', link: 'day=yom-kippur&overlay=sources&at=musaf.948&zoom=2.23' },
  {
    name: 'liturgy-openers',
    link: 'day=yom-kippur&at=musaf.392&zoom=2.5',
    then: (page) => page.locator('#popup .close-btn').click(),
  },
  {
    name: 'liturgy-closing',
    link: 'day=yom-kippur&at=maariv.757&zoom=2.2',
    then: (page) => page.locator('#popup .close-btn').click(),
  },
  {
    name: 'liturgy-friday-night',
    link: 'day=shabbat&at=friday-night.130&zoom=2.2',
    then: (page) => page.locator('#popup .close-btn').click(),
  },
  {
    name: 'liturgy-search',
    link: `day=shabbat&search=${encodeURIComponent('אבינו מלכנו')}`,
    returning: true,
    then: async (page) => {
      await showSearchPanel(page);
      await page.locator('.search-other-days').waitFor();
    },
    shown: ['.search-other-days'],
  },
  {
    name: 'liturgy-picker-open',
    link: 'day=weekday',
    returning: true,
    then: openDayList,
    shown: ['.day-list'],
  },
];
