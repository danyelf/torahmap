// Draws the welcome page's mockups: `node docs/plans/2026-12-28-welcome-page/mockups.mjs`.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
const here = (f) => new URL(f, import.meta.url).pathname;

const TEXTS = {
  tanakh: {
    he: 'תנ״ך',
    name: 'Tanakh',
    img: 'map-tanakh.jpg',
    ask: 'Where is Abraham named, after Genesis?',
    more: [
      'Which verses does the prayer book quote?',
      'Which haftarah goes with which portion?',
      'Where is the shalshelet sung?',
    ],
  },
  talmud: {
    he: 'תלמוד',
    name: 'Talmud',
    img: 'map-talmud.jpg',
    ask: 'Where does Rabbi Akiva come up?',
    more: [
      'Where are Hillel and Shammai named together?',
      'Which generation is speaking?',
      'Which verses does the Talmud cite?',
    ],
  },
  prayer: {
    he: 'סידור',
    name: 'Prayer',
    img: 'map-siddur.jpg',
    ask: 'What does Shabbat morning quote?',
    more: [
      'Which prayers come from Psalms?',
      'What does Yom Kippur say more than once?',
      'What is said only on Rosh Hashanah?',
    ],
  },
};
const all = Object.values(TEXTS);
const LEAD =
  'A concordance lists every place a word appears.<br>This shows you all of them at once.';
const brand = `<div class="brand"><span>מפת התנ״ך</span><h1>Torahmap</h1></div>`;
const find = `<div class="find"><span>Look up a word or a verse you know</span><b>Find</b></div>`;
const foot = `<footer>How this works &nbsp;·&nbsp; About &nbsp;·&nbsp; By Danyel Fisher</footer>`;
const css = `*{box-sizing:border-box;margin:0}body{background:#131313;color:#ddd;font:17px/1.5 system-ui}
main{max-width:1180px;margin:auto;padding:44px 32px 28px}.brand{font-family:Georgia,serif}.brand span{color:#999;font-size:20px}
h1{font-size:60px;line-height:1;color:#f2f2f2}.lead{font-size:23px;line-height:1.4;margin:18px 0 30px;color:#eee}
.he{color:#999;font-family:Georgia,serif}img{display:block;width:100%;object-fit:cover;background:#111}
.find{display:flex;justify-content:space-between;align-items:center;border:1px solid #666;border-radius:8px;padding:8px 8px 8px 18px;color:#999;background:#1c1d22}
.find b{background:#6cb0f5;color:#111;border-radius:6px;padding:8px 20px}footer{margin-top:34px;color:#999;font-size:15px}
a{color:#7fbcf8}h2{color:#f2f2f2;font-size:23px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin-bottom:28px}.card{border:1px solid #3a3b42;border-radius:10px;overflow:hidden;background:#1a1b20}
.card img{aspect-ratio:16/10}.card div{padding:16px 18px 20px}.card p{font-size:19px;color:#7fbcf8;margin-top:4px}
.band{display:grid;grid-template-columns:1.25fr 1fr;gap:34px;align-items:center;padding:26px 0;border-top:1px solid #333}.band img{border-radius:10px;aspect-ratio:16/9}
.band p{margin-top:9px}.band p:first-of-type{font-size:21px}
.hero{text-align:center;max-width:760px;margin:20px auto 40px}.hero .find{font-size:20px;text-align:left}.try{margin-top:16px;color:#aaa}
.strip{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.strip img{aspect-ratio:16/8;border-radius:8px;margin-bottom:8px}
@media(max-width:700px){main{padding:26px 18px}h1{font-size:44px}.lead{font-size:19px;margin:12px 0 20px}.cards,.band,.strip{grid-template-columns:1fr;gap:14px}
.card{display:grid;grid-template-columns:118px 1fr}.card img{height:100%;aspect-ratio:auto}.card div{padding:12px 14px}.card p{font-size:17px}h2{font-size:20px}.find b{padding:8px 12px}}`;

const PAGES = {
  'a-doors': `${brand}<p class="lead">${LEAD}</p><div class="cards">${all.map((t) => `<div class="card"><img src="${t.img}"><div><h2>${t.name} <span class="he">${t.he}</span></h2><p>${t.ask} →</p></div></div>`).join('')}</div>${find}${foot}`,
  'b-questions': `${brand}<p class="lead">${LEAD}</p>${all.map((t) => `<section class="band"><img src="${t.img}"><div><h2>${t.name} <span class="he">${t.he}</span></h2>${[t.ask, ...t.more].map((q) => `<p><a>${q}</a></p>`).join('')}</div></section>`).join('')}${foot}`,
  'c-look-up': `<div class="hero">${brand}<p class="lead">${LEAD}</p>${find}<p class="try">Try <a>Abraham</a> · <a>שלום</a> · <a>Micah 6:8</a> · <a>Rabbi Akiva</a></p></div><div class="strip">${all.map((t) => `<div><img src="${t.img}"><h2>${t.name} <span class="he">${t.he}</span></h2><a>${t.ask}</a></div>`).join('')}</div>${foot}`,
};
// Version B again, with Danyel's questions and an opening that explains the map.
const chapters = JSON.parse(
  readFileSync(here('../../../public/data/tanakh-structure.json'), 'utf8'),
).books[0].chapters.slice(0, 13);
const rows = chapters
  .map(
    (n, c) =>
      `<div class="row${c === 4 ? ' row-on' : ''}">${Array.from({ length: n }, (_, v) => `<i${c === 1 && v === 3 ? ' class="on"' : ''}></i>`).join('')}</div>`,
  )
  .join('');
const LAYERS = [
  ['plain', 'Genesis'],
  ['god', 'Two names of God'],
  ['length', 'Words in each verse'],
  ['echoes', 'Phrases that recur'],
];
const B2 = [
  {
    ...TEXTS.tanakh,
    img: 'map-god.jpg',
    is: 'A square is a verse, a row is a chapter, a block is a book.',
    qs: [
      'Which name of God, and where?',
      'Is he Jacob, or Israel?',
      'Which verses run longest?',
      'Which phrases come back?',
      'How old is each passage?',
    ],
  },
  {
    ...TEXTS.talmud,
    img: 'map-pair.jpg',
    is: 'A square is a line or two of text, a row is one side of a daf, a block is a tractate.',
    qs: [
      'Where do Rabbi Yochanan and Reish Lakish appear?',
      'Where does the Talmud argue kal va’homer?',
      'Which generation is speaking?',
    ],
  },
  {
    ...TEXTS.prayer,
    is: 'A square is a sentence, a block is a prayer. Shabbat morning also plays across the map of the Tanakh.',
    qs: [
      'Where does Shabbat morning take its words from?',
      'Where is Kaddish said on Shabbat?',
      'Where does Yom Kippur say Avinu Malkeinu?',
      'Where do the prayers name Abraham?',
    ],
  },
];
const b2 = `<div class="open"><div>${brand}<p class="lead">A map of the Tanakh, the Talmud and the prayers. Every verse has a place of its own, and it never moves.</p><p>Ask a question, and the verses that answer it light up, across the whole text at once.</p></div>
<figure class="key"><div class="rows">${rows}</div><figcaption><span><b style="background:#ffd34d"></b>one square, one verse</span><span><b class="ring"></b>one row, one chapter</span><span><b class="block"></b>the whole block, one book</span></figcaption></figure></div>
<h2 class="same">The same verses, asked different questions</h2><div class="layers">${LAYERS.map(([k, t]) => `<figure><img src="genesis-${k}.jpg"><figcaption>${t}</figcaption></figure>`).join('')}</div>
<p class="pick">What are you curious about?</p>
${B2.map((t) => `<section class="band"><img src="${t.img}"><div><h2>${t.name} <span class="he">${t.he}</span></h2><p class="is">${t.is}</p>${t.qs.map((q) => `<p><a>${q}</a></p>`).join('')}</div></section>`).join('')}${foot}`;
const b2css = `.open{display:grid;grid-template-columns:1fr 1fr;gap:50px;align-items:center}.row{display:flex;flex-direction:row-reverse;gap:3px;padding:2px;width:max-content;margin-left:auto;border:1.5px solid transparent}
.row i{width:9px;height:9px;background:#8b8b8b}.row i.on{background:#ffd34d;outline:2px solid #ffd34d}.row-on{border-color:#6cb0f5}.rows{border-right:3px solid #ddd;padding-right:6px}
.key figcaption{display:flex;flex-wrap:wrap;gap:6px 22px;margin-top:16px;color:#bbb;font-size:15px;justify-content:flex-end}.key b{display:inline-block;width:11px;height:11px;margin-right:7px}.key .ring{border:1.5px solid #6cb0f5;width:26px}.key .block{border-right:3px solid #ddd;width:5px;height:15px;vertical-align:-3px}
.same{margin:40px 0 14px}.layers{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.layers img{border-radius:8px;aspect-ratio:64/80;object-position:top}.layers figcaption{margin-top:8px;color:#bbb}
.pick{font:34px Georgia,serif;color:#f2f2f2;margin:44px 0 22px}.band p.is{color:#aaa;font-size:16px}.band img{aspect-ratio:16/11;object-fit:contain}
@media(max-width:700px){.open{grid-template-columns:1fr;gap:26px}.row i{width:6px;height:6px}.key figcaption{justify-content:flex-start}.layers{grid-template-columns:repeat(2,1fr)}}`;
PAGES['b2-questions'] = b2;
const browser = await chromium.launch();
await Promise.all(
  Object.entries(PAGES).flatMap(([name, body]) =>
    [
      ['desktop', 1280, 800],
      ['phone', 390, 780],
    ].map(async ([size, width, height]) => {
      const file = here(`.${name}-${size}.html`);
      writeFileSync(
        file,
        `<!doctype html><meta name=viewport content="width=device-width"><style>${css}${name === 'b2-questions' ? b2css : ''}</style><main>${body}</main>`,
      );
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(`file://${file}`);
      await page.screenshot({ path: here(`${name}-${size}.png`), fullPage: true });
      rmSync(file);
    }),
  ),
);
await browser.close();
