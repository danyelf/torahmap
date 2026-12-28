// Draws the welcome page's mockups: `node docs/plans/2026-12-28-welcome-page/mockups.mjs`.
import { chromium } from 'playwright';
import { writeFileSync, rmSync } from 'node:fs';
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
        `<!doctype html><meta name=viewport content="width=device-width"><style>${css}</style><main>${body}</main>`,
      );
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(`file://${file}`);
      await page.screenshot({ path: here(`${name}-${size}.png`), fullPage: true });
      rmSync(file);
    }),
  ),
);
await browser.close();
