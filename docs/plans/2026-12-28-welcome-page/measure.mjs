// Counts behind the welcome page's questions: `node docs/plans/2026-12-28-welcome-page/measure.mjs`.
import { readFileSync, readdirSync } from 'node:fs';
const read = (p) => JSON.parse(readFileSync(`public/data/${p}`, 'utf8'));
const plain = (s) =>
  s
    .replace(/[֑-ֽֿ-ׇ]/g, '')
    .replace(/[־׀]/g, ' ')
    .replace(/[^א-ת ]/g, '');
const PRE = '(?:^| )[והבלמכש]{0,3}';
const has = (w) => new RegExp(`${PRE}(?:${w})(?= |$)`);

const TORAH = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'];
const books = Object.entries(read('all-texts.json')).map(([book, chapters]) => ({
  book,
  verses: Object.values(chapters).flatMap((c) => Object.values(c).map((v) => plain(v.he))),
  psalms:
    book === 'Psalms'
      ? Object.entries(chapters).map(([n, c]) => [
          Number(n),
          Object.values(c).map((v) => plain(v.he)),
        ])
      : null,
}));
const count = (verses, w) => verses.filter((v) => has(w).test(v)).length;
const NAMES = {
  YHWH: 'יהוה',
  Elohim: 'אלהים|אלהינו|אלהיך|אלהיכם|אלהיהם|אלהי|אלהיו',
  ElohimAbs: 'אלהים',
  Jacob: 'יעקב',
  Israel: 'ישראל',
  Abraham: 'אברהם|אברם',
};
const table = (rows) =>
  console.table(
    Object.fromEntries(
      rows.map(([name, verses]) => [
        name,
        {
          verses: verses.length,
          ...Object.fromEntries(Object.entries(NAMES).map(([k, w]) => [k, count(verses, w)])),
        },
      ]),
    ),
  );
const psalms = books.find((b) => b.psalms).psalms;
const range = (a, b) => psalms.filter(([n]) => n >= a && n <= b).flatMap(([, v]) => v);
table([
  ['Tanakh', books.flatMap((b) => b.verses)],
  ['Torah', books.filter((b) => TORAH.includes(b.book)).flatMap((b) => b.verses)],
  ...books
    .filter((b) => ['Genesis', 'Exodus', 'Job', 'Ecclesiastes', 'Esther'].includes(b.book))
    .map((b) => [b.book, b.verses]),
  ['Psalms 1-41', range(1, 41)],
  ['Psalms 42-83', range(42, 83)],
  ['Psalms 84-150', range(84, 150)],
]);

const { days, sentences } = read('liturgy/sentences.json');
const PRAYER = { Abraham: 'אברהם|אברם', avinuMalkeinu: 'אבינו מלכנו', kaddish: 'יתגדל ויתקדש' };
console.table(
  Object.fromEntries(
    days.map((day, d) => {
      const said = sentences.flatMap(([text, times]) => Array(times[d]).fill(plain(text)));
      return [
        day,
        {
          sentences: said.length,
          ...Object.fromEntries(Object.entries(PRAYER).map(([k, w]) => [k, count(said, w)])),
        },
      ];
    }),
  ),
);

const talmud = readdirSync('public/data/talmud/texts').flatMap((f) =>
  read(`talmud/texts/${f}`).amudim.flat().map(plain),
);
const TERMS = [
  'קל וחומר',
  'תא שמע',
  'מאי טעמא',
  'מנא הני מילי',
  'גזרה שוה|גזירה שוה',
  'תיובתא',
  'תיקו',
  'מיתיבי',
];
console.log('Talmud segments', talmud.length);
for (const t of TERMS) console.log(t, count(talmud, t));
