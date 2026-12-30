// Draws this folder's pictures, as SVG. To PNG: magick -density 144 <name>.svg <name>.png
import { writeFileSync } from 'node:fs';

const WIDTH = 350;
const GAP = 34;

const SEFARIA = ['Links on Sefaria', 'How many later texts Sefaria links to each verse.'];
const COMMENTATORS = ['Commentators', 'Where one commentator comments on a verse or cites it.'];
const TALMUD = ['Babylonian Talmud', 'How many passages of the Babylonian Talmud cite…'];
const LITURGY = ['Liturgy', 'How many times five days of Ashkenazi prayer…'];
const REFERENCES = ['References', 'References to the Tanakh from later texts.'];
const TANAKH = [
  ['Trop', 'Shows the frequency of cantillation marks.'],
  ['Haftarah', 'Each Torah portion and its haftarah share a color.'],
  ['Verse Length', 'Color corresponds to each verse’s length.'],
  ['Echoes', 'Verses that share a phrase across the entire Tanakh.'],
  ['Text Dating', 'For each passage, the period scholarship dates it to.'],
];

const RABBIS = ['Rashi', 'Ramban', 'Ibn Ezra', 'Radak', 'Abarbanel'];
const LAW = ['Halakhah', 'Responsa', 'Jewish Thought', 'Kabbalah', 'Chasidut', 'Musar'];
const VERSE: Group = ['Verse commentary', ['Commentary', 'Quoting Commentary']];

type Group = [heading: string, names: string[]];
interface Column {
  title: string;
  text: string[];
  draw: (y: number) => [svg: string, bottom: number];
}

const text = (x: number, y: number, words: string, size: number, fill: string, bold = false) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${bold ? ' font-weight="bold"' : ''}>${words}</text>`;

const box = (y: number, height: number, stroke = '#4a4d55') =>
  `<rect x="0.5" y="${y + 0.5}" width="${WIDTH - 1}" height="${height}" rx="5" fill="#16181d" stroke="${stroke}"/>`;

/** The opening list; `marked` names what the option changes. */
const list =
  (groups: [string, string[][]][], marked: string[] = []) =>
  (y: number): [string, number] => {
    let svg = '';
    for (const [heading, rows] of groups) {
      svg += text(0, y + 18, heading, 15, '#e8e8ea', true);
      y += 28;
      for (const [name, detail] of rows) {
        svg += box(y, 44, marked.includes(name) ? '#6ab0f3' : undefined);
        svg += text(12, y + 19, name, 14, '#fff', true) + text(12, y + 36, detail, 12, '#a5a8b0');
        y += 50;
      }
      y += 8;
    }
    return [svg, y];
  };

/** An overlay's panel, its second menu open. */
const panel =
  (name: string, label: string, first: string[], groups: Group[], marked: string[] = []) =>
  (y: number): [string, number] => {
    let svg = text(0, y + 19, 'Overlay', 13, '#a5a8b0');
    svg += `<g transform="translate(90 ${y}) scale(0.742 1)"><rect x="0.5" y="0.5" width="${WIDTH - 1}" height="28" rx="5" fill="#16181d" stroke="#4a4d55"/></g>`;
    svg += text(102, y + 19, name, 14, '#fff', true);
    svg += text(0, y + 60, label, 13, '#a5a8b0');
    const top = y + 72;
    y = top + 8;
    let rows = '';
    const row = (words: string, x: number) => {
      rows += text(x, y + 14, words, 13, marked.includes(words) ? '#6ab0f3' : '#e8e8ea');
      y += 20;
    };
    first.forEach((words) => row(words, 12));
    for (const [heading, names] of groups) {
      rows += text(12, y + 15, heading, 12, '#8b8e96', true);
      y += 21;
      names.forEach((words) => row(words, 26));
    }
    return [svg + box(top, y + 6 - top) + rows, y + 16];
  };

function sheet(file: string, columns: Column[]) {
  const drawn = columns.map(({ title, text: lines, draw }, i) => {
    const head =
      text(0, 18, title, 18, '#fff', true) +
      lines.map((line, n) => text(0, 40 + n * 18, line, 13, '#c5c8d0')).join('');
    const [svg, bottom] = draw(94);
    return {
      svg: `<g transform="translate(${26 + i * (WIDTH + GAP)} 26)">${head}${svg}</g>`,
      bottom,
    };
  });
  const width = 52 + columns.length * (WIDTH + GAP) - GAP;
  const height = 40 + Math.max(...drawn.map(({ bottom }) => bottom));
  writeFileSync(
    `${import.meta.dirname}/${file}`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica Neue, Arial, sans-serif">` +
      `<rect width="${width}" height="${height}" fill="#0b0d12"/>${drawn.map(({ svg }) => svg).join('')}</svg>`,
  );
}

sheet('lists.svg', [
  {
    title: 'Today, and A',
    text: ['The list stays as it is.'],
    draw: list([['Overlays', [REFERENCES, LITURGY, TALMUD, ...TANAKH]]]),
  },
  {
    title: 'B, recommended',
    text: ['One overlay for each kind of link,', 'under two headings.'],
    draw: list(
      [
        ['In later texts', [SEFARIA, COMMENTATORS, TALMUD, LITURGY]],
        ['In the Tanakh', TANAKH],
      ],
      [SEFARIA[0], COMMENTATORS[0]],
    ),
  },
  {
    title: 'C',
    text: ['Liturgy and Babylonian Talmud', 'move inside References.'],
    draw: list([['Overlays', [REFERENCES, ...TANAKH]]]),
  },
]);

const ALL = ['All linked texts'];
sheet('menus.svg', [
  {
    title: 'A: References',
    text: ['Two names say what they count.', 'Everything else stays.'],
    draw: panel(
      'References',
      'Category',
      ALL,
      [
        VERSE,
        ['Commentators', RABBIS],
        ['Rabbinic', ['Talmud (all on Sefaria)', 'Midrash', 'Mishnah', 'Tosefta']],
        ['Law, thought and practice', [...LAW, 'Liturgy (all on Sefaria)', 'Second Temple']],
      ],
      ['Talmud (all on Sefaria)', 'Liturgy (all on Sefaria)'],
    ),
  },
  {
    title: 'B: Links on Sefaria',
    text: ['Only counts. Commentators, Talmud', 'and Liturgy have left the menu.'],
    draw: panel('Links on Sefaria', 'Category', ALL, [
      VERSE,
      ['Rabbinic', ['Midrash', 'Mishnah', 'Tosefta']],
      ['Law, thought and practice', [...LAW, 'Second Temple']],
    ]),
  },
  {
    title: 'B: Commentators',
    text: ['The five, with the colors, lines and', 'citation lists they have today.'],
    draw: panel('Commentators', 'Commentator', RABBIS, []),
  },
  {
    title: 'C: References',
    text: ['Two choices switch to the counts of', 'the Talmud map and the liturgy map.'],
    draw: panel(
      'References',
      'Category',
      ALL,
      [
        VERSE,
        ['Commentators', RABBIS],
        ['Rabbinic', ['Babylonian Talmud', 'Midrash', 'Mishnah', 'Tosefta']],
        ['Law, thought and practice', [...LAW, 'Liturgy', 'Second Temple']],
      ],
      ['Babylonian Talmud', 'Liturgy'],
    ),
  },
]);
