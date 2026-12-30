// Draws options.png beside this file: each pair of icons over the published screenshots of the
// pages that show them. Run from the repo's root, with ImageMagick and Inkscape installed:
// node docs/plans/2026-12-29-siddur-icons/mockups.ts <folder of the screenshots and Sefaria's icon>
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];

const BLUE = '#6cb2f7';
const YELLOW = '#ffd166';
const letter = (char: string, font: string, x: number, y: number, size: number) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${BLUE}" font-family="${font}">${char}</text>`;
const samech = (x: number, y: number, size: number) => letter('ס', 'Times New Roman', x, y, size);
const badge = `<circle cx="23" cy="23" r="8" fill="#1c1c1e" /><path d="M19.5 17.5v11l9-5.5z" fill="${YELLOW}" />`;
const book = `<path d="M15 9.5C12 7.5 8 7 4.5 7.5v16C8 23 12 23.5 15 25.5zM17 9.5C20 7.5 24 7 27.5 7.5v16C24 23 20 23.5 17 25.5z" fill="${BLUE}" />`;
const play = `<path d="M10 6.5v19l16-9.5z" fill="${YELLOW}" stroke="${YELLOW}" stroke-width="1.5" stroke-linejoin="round" />`;
const tav = letter('ת', 'Arial', 13, 21, 23);
const squares = [4, 3, 4, 2]
  .flatMap((length, row) =>
    Array.from(
      { length },
      (_, i) =>
        `<rect x="${22.5 - i * 6}" y="${4.5 + row * 6}" width="5" height="5" fill="${BLUE}" />`,
    ),
  )
  .join('');

const PAIRS = [
  {
    name: 'Now: a samech in both',
    siddur: samech(16, 24.1, 27),
    animated: samech(14, 23.5, 25) + badge,
  },
  { name: 'A. Book / play mark', siddur: book, animated: play },
  { name: 'B. Book / tav with play mark', siddur: book, animated: tav + badge },
  { name: 'C. Rows of squares / play mark', siddur: squares, animated: play },
];

/** An icon `size` wide, centered at `x`, `y`. */
const icon = (inside: string, x: number, y: number, size: number) =>
  `<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 32})"><rect x="0.5" y="0.5" width="31" height="31" rx="6" fill="#1c1c1e" stroke="#444" />${inside}</g>`;

interface Shot {
  file: string;
  /** The part of the screenshot shown. */
  crop: { x: number; y: number; width: number; height: number };
  /** The center of each icon in the screenshot. */
  siddur: [number, number][];
  animated: [number, number][];
}
const SHOTS: Shot[] = [
  {
    file: 'explore-liturgy-menu--desktop.png',
    crop: { x: 396, y: 652, width: 322, height: 160 },
    siddur: [[528, 751]],
    animated: [
      [573, 713],
      [528, 785],
    ],
  },
  {
    file: 'liturgy-animated--desktop.png',
    crop: { x: 396, y: 688, width: 322, height: 130 },
    siddur: [],
    animated: [[420, 800]],
  },
  {
    file: 'siddur-hodu--desktop.png',
    crop: { x: 4, y: 820, width: 322, height: 32 },
    siddur: [[286, 836]],
    animated: [],
  },
];

const dataUrl = (file: string) =>
  `data:image/png;base64,${readFileSync(join(folder, file)).toString('base64')}`;
const cropped = ({ file, crop: { x, y, width, height } }: Shot) =>
  `data:image/png;base64,${execFileSync('magick', [join(folder, file), '-crop', `${width}x${height}+${x}+${y}`, '+repage', 'png:-']).toString('base64')}`;
const text = (content: string, x: number, y: number) =>
  `<text x="${x}" y="${y}" font-size="14" font-weight="600" fill="#eee" font-family="Helvetica">${content}</text>`;

const COLUMN = 346;
const TOP = 130;
const HEIGHT = 520;

const sheet: string[] = [
  text('Sefaria’s icon', 24, 32),
  `<image x="24" y="42" width="56" height="56" href="${dataUrl('sefaria-apple-touch-icon.png')}" />`,
];
PAIRS.forEach(({ name, siddur, animated }, i) => {
  const left = 24 + i * COLUMN;
  sheet.push(text(name, left, TOP));
  sheet.push(icon(siddur, left + 32, TOP + 48, 64), icon(animated, left + 112, TOP + 48, 64));
  let y = TOP + 96;
  for (const shot of SHOTS) {
    const { crop } = shot;
    sheet.push(
      `<g transform="translate(${left - crop.x} ${y - crop.y})"><image x="${crop.x}" y="${crop.y}" width="${crop.width}" height="${crop.height}" href="${cropped(shot)}" />`,
      ...(i === 0
        ? []
        : [
            ...shot.siddur.map(([x, y]) => icon(siddur, x, y, 18)),
            ...shot.animated.map(([x, y]) => icon(animated, x, y, 18)),
          ]),
      '</g>',
    );
    y += crop.height + 12;
  }
});

const width = 24 + PAIRS.length * COLUMN;
const height = TOP + HEIGHT - 60;
const svg = join(folder, 'options.svg');
writeFileSync(
  svg,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * 2}" height="${height * 2}"><rect width="${width}" height="${height}" fill="#242424" />${sheet.join('')}</svg>`,
);
execFileSync('magick', [svg, new URL('options.png', import.meta.url).pathname], { stdio: 'pipe' });
rmSync(svg);
