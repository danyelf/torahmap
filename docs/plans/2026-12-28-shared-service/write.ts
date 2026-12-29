// Writes quotes.md from compare.ts's lists and the suggestions below.
// Run from the repo root: node docs/plans/2026-12-28-shared-service/write.ts lists.json
import { readFileSync, writeFileSync } from 'node:fs';

const ADD = 'add',
  RENAME = 'same words, one name',
  DROP = 'drop',
  GONE = 'goes with the text';
type Row = [suggestion: string, verses: string, why?: string];
const SIDDUR: Row[] = [
  [ADD, 'I.Samuel.2.2', 'only at stop 165: Koren does not have the words at 297'],
  [
    ADD,
    'Psalms.95.6 Psalms.31.6 Deuteronomy.34.10 Job.38.36 Isaiah.40.29 Proverbs.6.4 Psalms.15.2 Isaiah.44.6 Isaiah.11.12 Hosea.14.3 Psalms.126.2 Deuteronomy.28.59 Isaiah.57.15 Genesis.2.3 I.Kings.8.56 Psalms.86.11 Isaiah.25.9 Psalms.68.7 I.Samuel.2.6 Exodus.34.29 Psalms.79.13 Psalms.55.18 Lamentations.3.22 Psalms.68.20 Psalms.18.31 Isaiah.55.11 Lamentations.5.21 Job.25.2',
  ],
  [
    ADD,
    'I.Chronicles.17.27 Psalms.103.3 Isaiah.58.13',
    'its words are already named by hand in the siddur’s list',
  ],
  [
    ADD,
    'Psalms.42.2 Isaiah.59.17 Song.of.Songs.5.2 Isaiah.62.3 Isaiah.43.4 Song.of.Songs.5.10 Psalms.119.160 Isaiah.41.4 Proverbs.11.26 Exodus.30.23 Psalms.104.34',
    'Shir HaKavod is built from such phrases',
  ],
  [ADD, 'Psalms.19.1', 'the heading of a psalm said whole; too short to match'],
  [
    RENAME,
    'I.Chronicles.16.8',
    'I Chronicles, as the rest of Hodu; the liturgy map says Isaiah 12:4',
  ],
  [
    RENAME,
    'Psalms.136.1',
    'Psalms 136:1, as the rest of the psalm; the liturgy map says Psalms 106:1',
  ],
  [
    RENAME,
    'Exodus.30.17 Leviticus.6.1 Numbers.28.1',
    'the verse that opens the passage; the liturgy map says Exodus 6:10',
  ],
  [
    RENAME,
    'Numbers.15.37',
    'Numbers 15:37, as the rest of the paragraph; the liturgy map says Exodus 31:12',
  ],
  [RENAME, 'Psalms.121.4', 'Psalms 121:4, as agreed in #833; the liturgy map says Isaiah 5:27'],
  [
    RENAME,
    'Deuteronomy.11.20',
    'Deuteronomy 6:9: only the first paragraph of the Shema is said here',
  ],
  [RENAME, 'Exodus.40.7', 'Exodus 30:18, as the rest of the passage'],
  [RENAME, 'Leviticus.4.12', 'Leviticus 6:4, as the rest of the passage'],
  [RENAME, 'Numbers.29.36', 'Numbers 28:2, as the rest of the passage'],
  [RENAME, 'Leviticus.3.2', 'Leviticus 1:11, which is the verse said'],
  [RENAME, 'Psalms.46.12', 'Psalms 46:8, word for word the same'],
  [RENAME, 'Nehemiah.9.32', 'Deuteronomy 10:17, as in the Amidah'],
  [RENAME, 'Isaiah.37.16', 'II Kings 19:15, the earlier; Isaiah 37:16 says the same'],
  [RENAME, 'I.Kings.8.23', 'Deuteronomy 4:39, the earlier; I Kings 8:23 says the same'],
  [RENAME, 'Exodus.3.15', 'Exodus 3:6, the earlier; Exodus 3:15 says the same'],
  [RENAME, 'Psalms.108.7', 'Psalms 60:7, the earlier; Psalms 108:7 says the same'],
  [RENAME, 'Micah.4.2', 'Isaiah 2:3, the earlier; Micah 4:2 says the same'],
  [RENAME, 'Zechariah.12.1', 'Isaiah 51:13, the earlier; Zechariah 12:1 says the same'],
  [DROP, 'Psalms.133.1', 'the same pattern, how good and how pleasant, about something else'],
  [DROP, 'I.Chronicles.17.14', 'His throne is established; in the verse, David’s line’s'],
  [DROP, 'Esther.3.2', 'kneel and bow; in the verse, to Haman'],
  [DROP, 'Job.4.16', 'a form before the eyes; the prayer is about Moses'],
  [DROP, 'Song.of.Songs.4.14', 'two spices in a list'],
  [
    DROP,
    'Ezra.5.11 Psalms.45.18 I.Samuel.17.58 Nehemiah.9.19 II.Chronicles.20.7 Zechariah.7.9 Daniel.7.12 Exodus.3.16 I.Samuel.30.3 Isaiah.34.10',
    'common words',
  ],
  [
    GONE,
    'Isaiah.40.17 Isaiah.40.15 Psalms.121.2 Psalms.18.32',
    'Koren does not have these words here',
  ],
];
const LITURGY: Row[] = [
  [ADD, 'Psalms.111.10 Deuteronomy.33.4 Proverbs.1.8', 'said on waking'],
  [ADD, 'Deuteronomy.7.12 Leviticus.26.42', 'around the Binding of Isaac'],
  [ADD, 'Exodus.15.3', 'missing from the middle of the Song at the Sea'],
  [ADD, 'Isaiah.6.1', 'on a throne, high and exalted'],
  [ADD, 'Psalms.104.24', 'before the Shema'],
  [ADD, 'Psalms.68.5 Isaiah.52.8 Isaiah.40.5 Deuteronomy.4.4', 'as the Torah is taken out'],
  [ADD, 'Proverbs.3.16 Isaiah.42.21', 'as the Torah is raised'],
  [ADD, 'Psalms.106.2', 'the end of Shir HaKavod'],
  [RENAME, 'Numbers.4.37', 'Numbers 9:23, as agreed in #833; a new stop'],
  [
    RENAME,
    'Isaiah.12.4 Psalms.105.2 Psalms.105.3 Psalms.105.4 Psalms.105.7 Psalms.105.8 Psalms.105.10 Psalms.96.5 Psalms.96.7',
    'I Chronicles 16, in Hodu',
  ],
  [RENAME, 'Psalms.106.1', 'I Chronicles 16:34 in Hodu, Psalms 136:1 in Psalm 136'],
  [RENAME, 'Deuteronomy.32.36 Psalms.115.5 Psalms.115.8', 'Psalm 135'],
  [RENAME, 'Exodus.6.10 Exodus.31.12 Isaiah.5.27', 'see the first list'],
  [
    RENAME,
    'II.Kings.19.15 Exodus.3.6 Psalms.60.7 Isaiah.51.13',
    'the earlier of two that say the same, so these stay as they are',
  ],
  [DROP, 'Jeremiah.14.22 Lamentations.4.12 Ezra.3.2', 'chance matches, as agreed in #833'],
  [
    GONE,
    'Psalms.100.1 Psalms.100.2 Psalms.100.3 Psalms.100.4 Psalms.100.5',
    'Psalm 100: weekdays only',
  ],
  [
    GONE,
    'Psalms.130.1 Psalms.130.2 Psalms.130.3 Psalms.130.4 Psalms.130.5 Psalms.130.6 Psalms.130.7 Psalms.130.8',
    'Psalm 130: between Rosh Hashanah and Yom Kippur',
  ],
  [
    GONE,
    'Numbers.28.11 Numbers.28.12 Numbers.28.13 Numbers.28.14 Numbers.28.15 Numbers.28.20',
    'Rosh Chodesh',
  ],
  [GONE, 'Esther.3.13 Esther.9.25', 'Purim'],
  [GONE, 'Exodus.34.6 Exodus.34.7 Isaiah.11.2', 'festivals, as the ark is opened'],
  [
    GONE,
    'Psalms.24.2 Psalms.24.3 Psalms.24.4 Psalms.24.5 Psalms.24.6 Psalms.24.7 Psalms.24.8 Psalms.24.9 Psalms.24.10',
    'Psalm 24: festivals on a weekday',
  ],
  [
    GONE,
    Array.from({ length: 13 }, (_, i) => `Psalms.27.${i + 1}`).join(' '),
    'Psalm 27: Elul to the end of Sukkot',
  ],
  [
    GONE,
    'Isaiah.43.16 Psalms.144.10 Jeremiah.23.6 Psalms.121.7 Psalms.121.8 Isaiah.2.4 Deuteronomy.30.4 Deuteronomy.30.5 Deuteronomy.20.4 Psalms.107.14 Psalms.107.8 Isaiah.35.10',
    'prayers for the state, its soldiers and captives: left out of the siddur, as said in some congregations only',
  ],
];
const { A, B } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const byVerse = (rows: Row[]) =>
  new Map(rows.flatMap((r) => r[1].split(' ').map((v) => [v, r] as const)));
const ref = (v: string) => {
  const m = v.match(/^(.*)\.(\d+)\.(\d+)$/)!;
  return `${m[1].replaceAll('.', ' ')} ${m[2]}:${m[3]}`;
};
const check = (rows: Row[], have: string[]) => {
  const m = byVerse(rows);
  const no = have.filter((v) => !m.has(v)),
    extra = [...m.keys()].filter((v) => !have.includes(v));
  if (no.length || extra.length) throw new Error(`no suggestion: ${no}; not in the list: ${extra}`);
  return m;
};
const a = check(
    SIDDUR,
    A.map((x: any) => x.verses[0]),
  ),
  b = check(
    LITURGY,
    B.map((x: any) => x.verse),
  );
const short = (t: string) => {
  const w = t.split(' ');
  return w.length > 9 ? w.slice(0, 9).join(' ') + ' …' : t;
};
const out: string[] = [];
const count = new Map<string, [number, number]>();
const headA: Record<string, string> = {
  [ADD]: 'Add to the shared list by hand',
  [RENAME]: 'Both have the words, and name different verses',
  [DROP]: 'Drop: the words match by chance',
  [GONE]: 'Not in Koren, so the stop goes',
};
for (const k of [RENAME, ADD, RENAME, DROP, GONE]) {
  const verses = [...new Set<string>(A.map((x: any) => x.verses[0]))].filter(
    (v) => a.get(v)![0] === k,
  );
  count.set(k, [verses.length, A.filter((x: any) => a.get(x.verses[0])![0] === k).length]);
  out.push(
    `### ${headA[k]} (${verses.length})`,
    '',
    '| Verse | Stops | Prayer | Words | Note |',
    '|---|---|---|---|---|',
  );
  for (const v of verses) {
    const s = A.filter((x: any) => x.verses[0] === v);
    out.push(
      `| ${ref(v)} | ${s.map((x: any) => x.stop).join(', ')} | ${[...new Set(s.map((x: any) => x.sec))].join(', ')} | ${short(s[0].quote)} | ${a.get(v)![2] ?? ''} |`,
    );
  }
  out.push('');
}
const outB: string[] = [];
const countB = new Map<string, number>();
const headB: Record<string, string> = {
  [ADD]: 'New to the siddur',
  [RENAME]: 'Same words as another verse',
  [DROP]: 'Drop: the words match by chance',
  [GONE]: 'Not said on an ordinary Shabbat',
};
for (const k of [ADD, RENAME, DROP, GONE]) {
  const rows = LITURGY.filter((r) => r[0] === k);
  const n = rows.reduce((s, r) => s + r[1].split(' ').length, 0);
  countB.set(k, n);
  outB.push(`### ${headB[k]} (${n})`, '', '| Verses | Words | Note |', '|---|---|---|');
  for (const r of rows) {
    const vs = r[1].split(' ');
    outB.push(
      `| ${vs.map(ref).join(', ')} | ${
        k === GONE
          ? ''
          : vs
              .slice(0, 4)
              .map((v) => short(B.find((x: any) => x.verse === v).quote))
              .join('<br>')
      } | ${r[2] ?? ''} |`,
    );
  }
  outB.push('');
}
writeFileSync(
  new URL('quotes.md', import.meta.url),
  `# The two lists of quotes, compared

Status: Danyel is going through it (#799). Decided on 2026-12-28: where two verses say the same and no
neighbor settles it, the earlier is named; and four doubtful echoes are dropped (Psalms 133:1,
I Chronicles 17:14, Esther 3:2, Job 4:16). Both maps will use Koren's text, with quotes found by matching
words and the rest added by hand. The suggestions are Claude's, from reading each phrase beside its verse.
Written by \`write.ts\` from what \`compare.ts\` finds.

## 1. In the siddur, not on the liturgy map

${A.length} of the siddur's 340 stops, ${new Set(A.map((x: any) => x.verses[0])).size} verses, whose first verse the liturgy map does not name in Shabbat morning.

${out.join('\n')}
## 2. On the liturgy map, not in the siddur

${B.length} verses the liturgy map names in Shabbat morning and no stop of the siddur does.

${outB.join('\n')}`,
);
console.log(Object.fromEntries(count), Object.fromEntries(countB));
