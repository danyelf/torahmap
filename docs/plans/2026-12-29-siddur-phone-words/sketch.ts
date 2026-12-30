// Draws the sketches of this design: the siddur's page on a phone, from the page's own layout, rows,
// colors and timing, but drawn by Inkscape and not a browser. Throwaway.
// Needs Inkscape, ffmpeg and measure.ts's widths.json. Run from the repo's root with:
// node --import ./build/no-page.ts <this file> [name]...

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import {
  FIT_MARGIN,
  MAP_BACKGROUND,
  boxAround,
  buildItemGeometry,
  cameraToFit,
  cubicsLength,
  pointAlong,
  squareCenter,
  worldToScreen,
  type Camera,
} from '@torahmap/engine';
import { sectionLabelReach } from '@torahmap/kit/labels/mapLabels.ts';
import { parseVerseId, verseRef } from '@torahmap/link/tanakh';
import { SERVICE_FILE, stopsOf, type ServiceFile } from '@torahmap/liturgy/animated/service.ts';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { headColor, lineColor } from '@torahmap/siddur/colors.ts';
import { drawingOf } from '@torahmap/siddur/drawing.ts';
import { stepOf } from '@torahmap/siddur/hops.ts';
import { smoothPace } from '@torahmap/siddur/pace.ts';
import { opensSection, passageOf, passedBefore } from '@torahmap/siddur/passage.ts';
import { fadeAt } from '@torahmap/siddur/picture.ts';
import { alongLegs, hopTimes, legsOf, lineAt, rollAt } from '@torahmap/siddur/roll.ts';
import { smoothHops } from '@torahmap/siddur/spline.ts';
import { trailAt } from '@torahmap/siddur/trail.ts';
import { SECTION_SIZE, bookBoxes } from '@torahmap/tanakh/labels.ts';
import { tanakhMap } from '@torahmap/tanakh/map.ts';
import { STRUCTURE_FILE } from '@torahmap/tanakh/verseTexts.ts';
import { colorToCss } from '@torahmap/utils';
import { downsample, rasterize } from '../../../build/link-pictures/raster.ts';

const dir = import.meta.dirname;
const read = (f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
const file: ServiceFile = read(SERVICE_FILE('shabbat-morning'));
const width: Record<string, number> = JSON.parse(readFileSync(`${dir}/widths.json`, 'utf8'));
const { map, bounds, data } = tanakhMap(new Map([[STRUCTURE_FILE, read(STRUCTURE_FILE)]]) as never);
const stops = stopsOf(file);
const passage = passageOf(file);
const { words, rows, halts, quoted } = passage;
const { hops, pictureOf } = drawingOf(file, stops, map);
const smooth = smoothHops(hops);
const own = hops.map((hop) => stepOf(hop).ms);
const legs = legsOf(halts, passedBefore(passage), own);
const hopMs = hopTimes(legs, hops.length);
const lengths = smooth.map((hop) => cubicsLength(hop));
const pace = smoothPace(
  legs.map(({ stop, hops }) => (hops ? lengths[stop] : 0)),
  legs.map(({ ms }) => ms),
);
const books = bookBoxes(map.items, data.books);
const itemOf = new Map(map.items.map((i) => [i.id, i]));
const maxX = bounds.width + sectionLabelReach(SECTION_SIZE);

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Screen {
  w: number;
  h: number;
  /** Where the map's canvas is, and the words. */
  canvas: Box;
  words: Box | null;
  size: number;
  player: number;
  /** Today's one line of Hebrew in the bar. */
  caption?: boolean;
  hint?: boolean;
  /** A row too long is set smaller, as on a desktop, in place of wrapping. */
  shrink?: boolean;
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const HEBREW = "font-family='Times New Roman' direction='rtl'";
const SANS = "font-family='Helvetica Neue'";

/** The roll: each row's lines of words, and how far down it is. */
function layRoll(w: number, size: number, shrink = false) {
  const lines: {
    y: number;
    size: number;
    words: number[];
    more: boolean;
    small: boolean;
    name?: string;
    dots?: number;
    from: number;
  }[] = [];
  const centers: number[] = [];
  let y = 0;
  rows.forEach((row) => {
    if (opensSection(words, row.from)) y += size;
    if (row.psalm) {
      lines.push({
        y: y + size * 0.55,
        size: Math.max(12, size * 0.52),
        words: [],
        more: false,
        small: false,
        name: `Psalm ${row.psalm}`,
        from: row.from,
      });
      y += size * 0.85;
    }
    const top = y;
    let own = row.small ? size * 0.7 : size;
    if (row.dots) {
      lines.push({ y, size, words: [], more: false, small: false, dots: row.dots, from: row.from });
      y += size * (0.4 + 0.18 * row.dots);
    } else {
      const all = Array.from({ length: row.end - row.from }, (_, i) => row.from + i);
      const em = (ws: number[]) =>
        ws.reduce((s, i) => s + width[words[i].word] + 0.25, -0.25) + (row.more ? 1 : 0);
      let parts = [all];
      if (em(all) * own > w) {
        if (shrink) own = w / em(all);
        else {
          // Balanced: the split whose longer half is shortest.
          let best = 1;
          for (let k = 1; k < all.length; k++) {
            const longer = (at: number) => Math.max(em(all.slice(0, at)), em(all.slice(at)));
            if (longer(k) < longer(best)) best = k;
          }
          parts = [all.slice(0, best), all.slice(best)];
        }
      }
      parts.forEach((ws, i) => {
        lines.push({
          y: y + own * 1.02,
          size: own,
          words: ws,
          more: row.more && i === parts.length - 1,
          small: row.small,
          from: row.from,
        });
        y += own * 1.4;
      });
    }
    centers.push((top + y) / 2);
  });
  return { lines, depths: halts.map(({ row }) => centers[row]) };
}
const rolls = new Map<string, ReturnType<typeof layRoll>>();
const rollFor = (w: number, size: number, shrink?: boolean) => {
  const key = `${w} ${size} ${shrink}`;
  if (!rolls.has(key)) rolls.set(key, layRoll(w, size, shrink));
  return rolls.get(key)!;
};

const maps = new Map<string, string>();
/** The map's squares as an embedded picture, at the stop the colors have reached. */
function mapImage(camera: Camera, box: Box, stop: number): string {
  const key = `${box.w} ${box.h} ${stop}`;
  if (maps.has(key)) return maps.get(key)!;
  const { large: _, halo: __, ...picture } = pictureOf(stop);
  const geometry = buildItemGeometry(map.items, picture);
  const {
    width: pw,
    height: ph,
    rgb,
  } = downsample(
    rasterize(geometry, map.items.length, camera, { width: box.w, height: box.h }, 4),
    2,
  );
  const png = new PNG({ width: pw, height: ph });
  for (let p = 0; p < pw * ph; p++) {
    for (let c = 0; c < 3; c++) png.data[p * 4 + c] = Math.round(rgb[p * 3 + c] * 255);
    png.data[p * 4 + 3] = 255;
  }
  const uri = `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
  maps.set(key, uri);
  return uri;
}

function draw(s: Screen, position: number): string {
  const { canvas, player } = s;
  const under = Math.max(0, canvas.y + canvas.h - (s.h - player));
  const view = { width: canvas.w, height: canvas.h };
  const camera = cameraToFit(
    { minX: 0, minY: 0, maxX, maxY: bounds.height },
    canvas.w,
    canvas.h,
    LINK_KEYS.zoom,
    { bottom: under + FIT_MARGIN },
  );
  const on = (p: { x: number; y: number }) => {
    const q = worldToScreen(p, camera, view);
    return { x: q.x + canvas.x, y: q.y + canvas.y };
  };
  const out: string[] = [];
  const along = alongLegs(legs, position);
  const line = lineAt(legs, pace(along));
  const { from, to, fade } = fadeAt(line, line, stops.length - 1);
  const lit = fade > 0.5 ? to : from;
  out.push(`<rect width="${s.w}" height="${s.h}" fill="${colorToCss(MAP_BACKGROUND)}"/>`);
  out.push(
    `<image x="${canvas.x}" y="${canvas.y}" width="${canvas.w}" height="${canvas.h}" href="${mapImage(camera, canvas, lit)}"/>`,
  );
  for (const b of books) {
    const p = on({ x: b.maxX, y: b.minY });
    out.push(
      `<text x="${p.x}" y="${p.y - 4}" text-anchor="end" ${SANS} font-size="5.5" font-weight="700" fill="#eee">${esc(b.hebrewName)}</text>`,
    );
  }
  for (const { index, opacity, start, end } of trailAt(line, line, stops.length - 1)) {
    const hop = smooth[index];
    const pts = Array.from({ length: 41 }, (_, i) =>
      on(pointAlong(hop, start + ((end - start) * i) / 40)),
    );
    out.push(
      `<polyline fill="none" stroke="${colorToCss(headColor(lineColor(file, stops[index + 1].line)))}" stroke-opacity="${opacity}" stroke-width="1.6" points="${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/>`,
    );
  }
  const head = on(squareCenter(itemOf.get(stops[lit].place.verses[0])!));
  const { line: said } = stops[lit];
  out.push(
    `<rect x="${head.x - 3.5}" y="${head.y - 3.5}" width="7" height="7" fill="${colorToCss(headColor(lineColor(file, said)))}"/>`,
  );

  if (s.words) {
    const { x, y, w, h } = s.words;
    const inner = w - 24;
    const { lines, depths } = rollFor(inner, s.size, s.shrink);
    const roll = rollAt(legs, along);
    const halt = Math.min(halts.length - 1, Math.floor(roll));
    const next = depths[Math.min(halts.length - 1, halt + 1)];
    const depth = depths[halt] + (roll - halt) * (next - depths[halt]);
    const now = new Set(quoted[halts[Math.min(halts.length - 1, Math.round(roll))].stop]);
    out.push(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".22" stop-color="#888"/><stop offset=".36" stop-color="#fff"/><stop offset=".64" stop-color="#fff"/><stop offset=".78" stop-color="#888"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="m"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#g)"/></mask></defs><g mask="url(#m)">`,
    );
    const cx = x + 20 + inner / 2 - 8;
    for (const l of lines) {
      const ly = y + h / 2 + l.y - depth;
      if (ly < y - 200 || ly > y + h + 40) continue;
      const fill = (i: number) => {
        const q = words[i].quotes;
        if (q === null) return '#8a8a8a';
        const c = lineColor(file, q);
        return colorToCss(now.has(i) ? headColor(c) : c);
      };
      if (l.name)
        out.push(
          `<text x="${cx}" y="${ly}" text-anchor="middle" ${SANS} font-weight="600" font-size="${l.size}" fill="#b4b4b4">${l.name}</text>`,
        );
      else if (l.dots)
        for (let i = 0; i < l.dots; i++)
          out.push(
            `<circle cx="${cx}" cy="${ly + s.size * (0.25 + 0.18 * i)}" r="${s.size * 0.05}" fill="${fill(l.from)}"/>`,
          );
      else {
        // Each word on its own, right to left.
        const total =
          l.words.reduce((a, i) => a + (width[words[i].word] + 0.25) * l.size, -0.25 * l.size) +
          (l.more ? l.size : 0);
        let right = cx + total / 2;
        for (const i of l.words) {
          const ww = width[words[i].word] * l.size;
          out.push(
            `<text x="${right - ww / 2}" y="${ly}" text-anchor="middle" ${HEBREW} font-size="${l.size}" fill="${fill(i)}">${esc(words[i].word)}</text>`,
          );
          right -= ww + 0.25 * l.size;
        }
        if (l.more)
          out.push(
            `<text x="${right - l.size * 0.35}" y="${ly}" text-anchor="middle" ${HEBREW} font-size="${l.size}" fill="#8a8a8a">…</text>`,
          );
      }
    }
    out.push('</g>');
    const part = file.parts[file.lines[said].part];
    out.push(
      `<text transform="translate(${x + 14} ${y + h / 2}) rotate(-90)" text-anchor="middle" ${SANS} font-size="12" font-weight="600" fill="${colorToCss(lineColor(file, said))}">${esc(part)}</text>`,
    );
  }

  // The bar.
  const top = s.h - player;
  const stop = stops[Math.floor(position)];
  const text = file.text[file.lines[stop.line].text];
  const section = text.section.length > 34 ? `${text.section.slice(0, 32)}…` : text.section;
  out.push(`<rect y="${top}" width="${s.w}" height="${player}" fill="#0c0c0e"/>`);
  out.push(
    `<text x="16" y="${top + 24}" ${SANS} font-size="13" fill="#fff" font-weight="600">${esc(section)}<tspan fill="#aaa" font-weight="400">  ·  </tspan><tspan font-weight="400">${esc(verseRef(parseVerseId(stop.place.verses[0])!))}</tspan></text>`,
  );
  if (s.caption) {
    const ws = text.words.slice(Math.max(0, stop.place.at - 1), stop.place.at + 8);
    const upright = s.h > s.w;
    let right = s.w - 16;
    for (const [i, word] of ws.entries()) {
      const ww = width[word] * 18;
      if (right - ww < (upright ? 16 : s.w * 0.56)) break;
      const marked = stop.place.marked.includes(Math.max(0, stop.place.at - 1) + i);
      out.push(
        `<text x="${right - ww / 2}" y="${top + (upright ? 50 : 24)}" text-anchor="middle" ${HEBREW} font-size="18" fill="${marked ? '#fff' : '#808080'}">${esc(word)}</text>`,
      );
      right -= ww + 4.5;
    }
  }
  const mid = s.h - 26;
  out.push(
    `<circle cx="34" cy="${mid}" r="18" fill="#fff"/><path d="M29 ${mid - 7}h4v14h-4zM35 ${mid - 7}h4v14h-4z" fill="#111"/>`,
  );
  out.push(
    `<rect x="66" y="${mid - 16}" width="40" height="32" rx="16" fill="none" stroke="#777"/><text x="86" y="${mid + 5}" text-anchor="middle" ${SANS} font-size="14" font-weight="600" fill="#fff">1×</text>`,
  );
  const track = s.w - 16 - 120;
  stops.forEach(({ line }, i) =>
    out.push(
      `<rect x="${120 + (track * i) / stops.length}" y="${mid - 4}" width="${track / stops.length + 0.4}" height="8" fill="${colorToCss(lineColor(file, line))}"/>`,
    ),
  );
  out.push(
    `<rect x="${118 + (track * position) / stops.length}" y="${mid - 11}" width="4" height="22" rx="2" fill="#fff"/>`,
  );
  const zoomX = s.words && !s.shrink ? canvas.x + 12 : s.w - 52;
  for (const [i, sign] of ['+', '−'].entries())
    out.push(
      `<rect x="${zoomX}" y="${canvas.y + canvas.h - under - 84 + i * 38}" width="36" height="36" rx="4" fill="#000" fill-opacity=".7"/><text x="${zoomX + 18}" y="${canvas.y + canvas.h - under - 59 + i * 38}" text-anchor="middle" ${SANS} font-size="20" fill="#ccc">${sign}</text>`,
    );
  if (s.hint)
    out.push(
      `<text x="${s.w / 2}" y="36" text-anchor="middle" ${SANS} font-size="13" fill="#aaa">Turn your phone sideways</text>`,
    );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s.w}" height="${s.h}" viewBox="0 0 ${s.w} ${s.h}">${out.join('\n')}</svg>`;
}

const PLAYER = 86;
const side = (w: number, h: number): Screen => {
  const col = Math.round(w * 0.36);
  return {
    w,
    h,
    player: PLAYER,
    size: 18,
    canvas: { x: col, y: 0, w: w - col, h },
    words: { x: 0, y: 0, w: col, h: h - PLAYER },
  };
};
const below = (w: number, h: number, share: number, size: number): Screen => {
  const tall = Math.round(share * (h - PLAYER));
  return {
    w,
    h,
    player: PLAYER,
    size,
    hint: true,
    canvas: { x: 0, y: 0, w, h: h - PLAYER - tall },
    words: { x: 0, y: h - PLAYER - tall, w, h: tall },
  };
};
const today = (w: number, h: number, player: number): Screen => ({
  w,
  h,
  player,
  size: 18,
  canvas: { x: 0, y: 0, w, h },
  words: null,
  caption: true,
  hint: h > w,
});
/** The desktop's place, under Samuel, at a phone's size. */
const inGap = (w: number, h: number): Screen => {
  const base = today(w, h, PLAYER);
  const cam = cameraToFit({ minX: 0, minY: 0, maxX, maxY: bounds.height }, w, h, LINK_KEYS.zoom, {
    bottom: PLAYER + FIT_MARGIN,
  });
  const box = (n: string) => boxAround(map.items.filter(({ id }) => id.startsWith(`${n}.`)));
  const [sam, song] = [box('II.Samuel'), box('Song.of.Songs')];
  const a = worldToScreen({ x: (sam.minX + sam.maxX) / 2, y: sam.maxY }, cam, {
    width: w,
    height: h,
  });
  const b = worldToScreen({ x: 0, y: song.minY }, cam, { width: w, height: h });
  const tall = b.y - a.y;
  return {
    ...base,
    caption: false,
    size: 0.17 * tall,
    shrink: true,
    words: { x: a.x - 2 * tall, y: a.y - tall, w: 4 * tall, h: 3 * tall },
  };
};

const HODU = 89,
  SHEMA = 180,
  PSALM = 84;
const STILLS: Record<string, [Screen, number]> = {
  'sideways-today': [today(844, 390, PLAYER), HODU],
  'sideways-gap': [inGap(844, 390), HODU],
  'sideways-beside-shema': [side(844, 390), SHEMA],
  'sideways-beside-small': [side(667, 331), SHEMA],
  'upright-today': [today(390, 664, 112), HODU],
  'upright-below-shema': [below(390, 664, 0.42, 20), SHEMA],
  'upright-below-tall': [below(390, 844, 0.42, 20), SHEMA],
};
const FILMS: Record<string, [Screen, number]> = {
  'sideways-playing': [side(844, 390), PSALM],
  'upright-playing': [below(390, 664, 0.42, 20), PSALM],
};
const only = process.argv.slice(2);
const wanted = (name: string) => only.length === 0 || only.includes(name);
const tmp = `${dir}/tmp`;
mkdirSync(tmp, { recursive: true });
const inkscape = (files: string[], dpi: number) =>
  execFileSync('inkscape', ['--export-type=png', `--export-dpi=${dpi}`, ...files], {
    stdio: ['ignore', 'ignore', 'ignore'],
  });

for (const [name, [screen, stop]] of Object.entries(STILLS)) {
  if (!wanted(name)) continue;
  writeFileSync(`${tmp}/${name}.svg`, draw(screen, stop));
  inkscape([`${tmp}/${name}.svg`], 192);
  execFileSync('mv', [`${tmp}/${name}.png`, `${dir}/${name}.png`]);
  console.log(name);
}
const FRAME_MS = 100;
for (const [name, [screen, start]] of Object.entries(FILMS)) {
  if (!wanted(name)) continue;
  const files: string[] = [];
  let position = start;
  for (let i = 0; i < 140; i++) {
    const svg = `${tmp}/f${String(i).padStart(3, '0')}.svg`;
    writeFileSync(svg, draw(screen, position));
    files.push(svg);
    let left = FRAME_MS;
    while (left > 0) {
      const at = Math.floor(position + 1e-9);
      const rest = (at + 1 - position) * hopMs[at];
      if (rest > left) {
        position += left / hopMs[at];
        left = 0;
      } else {
        position = at + 1;
        left -= rest;
      }
    }
  }
  for (let i = 0; i < files.length; i += 20) inkscape(files.slice(i, i + 20), 144);
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-framerate',
    String(1000 / FRAME_MS),
    '-i',
    `${tmp}/f%03d.png`,
    '-filter_complex',
    'split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none',
    `${dir}/${name}.gif`,
  ]);
  console.log(name, 'reached stop', position);
}
rmSync(tmp, { recursive: true });
