// The spider sketches for the echoes view (#651): each verse grows hairlines toward the verses that
// echo it, coloured by the step of distance. Draws each mode in three views (the whole Tanakh, the
// Prophets and Chronicles, Isaiah beside II Kings) and stacks each view's modes into a sheet.
// Writes PNGs to scripts/print/out/spiders/.
//
//   node scripts/print/echoes/spiders/render.ts [mode ...]
//
// Modes:
//   10-14-plain, -taper, -fade, -bright-tip, -arrowhead   every pointer 10 long, 14 to another
//       section, with a hint of which end it leaves from (the default, the last round)
//   constant-6, constant-10, constant-15   every pointer the same length, whatever the distance
//   fixed-length   5 within a book, 10 to another book of the section, 20 to another section
//   brushed        fixed-length dimmed, with one verse or chapter's lines drawn all the way
//   full-length-straight, full-length-curved   every line all the way, faint
// Lengths are in map units; a verse square is 6.

import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { spiderData, type SpiderVerse } from './data.ts';

const OUT = `${process.cwd()}/scripts/print/out/spiders/`;
const WORDS = 5;
const DIRECTION_MODES = [
  '10-14-plain',
  '10-14-taper',
  '10-14-fade',
  '10-14-bright-tip',
  '10-14-arrowhead',
];
const modes = process.argv.length > 2 ? process.argv.slice(2) : DIRECTION_MODES;

const { verses: V, steps: S } = spiderData(WORDS);

interface Frame {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const box = (f: (v: SpiderVerse) => boolean, pad: number): Frame => {
  const vs = V.filter(f);
  const xs = vs.map((v) => v.x);
  const ys = vs.map((v) => v.y);
  return {
    x0: Math.min(...xs) - pad,
    y0: Math.min(...ys) - pad,
    x1: Math.max(...xs) + pad,
    y1: Math.max(...ys) + pad,
  };
};
const views: Record<
  string,
  { frame: Frame; width: number; brush: (v: SpiderVerse) => boolean; label: string }
> = {
  whole: {
    frame: box(() => true, 12),
    width: 2400,
    label: 'brushed: I Chronicles 16 (built from Psalms 96, 105, 106)',
    brush: (v) => v.book === 'I Chronicles' && v.chapter === 16,
  },
  middle: {
    frame: box((v) => /Kings|Samuel|Chronicles|Isaiah|Jeremiah/.test(v.book), 14),
    width: 2400,
    label: 'brushed: Jeremiah 52 (II Kings 24–25)',
    brush: (v) => v.book === 'Jeremiah' && v.chapter === 52,
  },
  zoom: {
    frame: box((v) => v.book === 'Isaiah' || v.book === 'II Kings', 14),
    width: 1800,
    label: 'brushed: Isaiah 36:1 (II Kings 18:13)',
    brush: (v) => v.book === 'Isaiah' && v.chapter === 36 && v.verse === 1,
  },
};

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id=c></canvas>');
const files: string[] = [];
for (const [view, { frame, width, label, brush }] of Object.entries(views)) {
  const brushed = V.flatMap((v, i) => (brush(v) ? [i] : []));
  const sheet: string[] = [];
  for (const mode of modes) {
    const url = await page.evaluate(
      ({ V, S, frame, width, mode, brushed }) => {
        const c = document.getElementById('c') as HTMLCanvasElement;
        const k = width / (frame.x1 - frame.x0);
        c.width = width;
        c.height = Math.round((frame.y1 - frame.y0) * k);
        const g = c.getContext('2d')!;
        const sx = (x: number) => (x - frame.x0) * k;
        const sy = (y: number) => (y - frame.y0) * k;
        type Point = { x: number; y: number };
        g.fillStyle = '#131313';
        g.fillRect(0, 0, c.width, c.height);
        const isBrushed = new Set(mode === 'brushed' ? brushed : []);
        const targets = new Set<number>();
        for (const i of isBrushed) for (const [o] of V[i].links) targets.add(o);
        for (const [i, v] of V.entries()) {
          g.fillStyle =
            targets.has(i) || isBrushed.has(i) ? '#e8e8e8' : v.links.length ? '#4a4a4a' : '#2e2e2e';
          g.fillRect(sx(v.x - 2.2), sy(v.y - 2.2), 4.4 * k, 4.4 * k);
        }
        // The arc from a to b bends to the left of its travel, so the two directions of a pair part.
        const arc = (a: Point, b: Point) => {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const cx = (a.x + b.x) / 2 - dy * 0.25;
          const cy = (a.y + b.y) / 2 + dx * 0.25;
          g.beginPath();
          g.moveTo(sx(a.x), sy(a.y));
          g.quadraticCurveTo(sx(cx), sy(cy), sx(b.x), sy(b.y));
          g.stroke();
        };
        const rgba = (col: number[], a: number) => `rgba(${col.join(',')},${a})`;
        // A straight pointer from a toward b, `len` long, or all the way.
        const pointer = (a: Point, b: Point, len?: number) => {
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          const t = len === undefined ? 1 : Math.min(1, len / d);
          g.beginPath();
          g.moveTo(sx(a.x), sy(a.y));
          g.lineTo(sx(a.x + (b.x - a.x) * t), sy(a.y + (b.y - a.y) * t));
          g.stroke();
        };
        // A pointer `len` long from a toward b, with a hint of which end it leaves from.
        const styled = (a: Point, b: Point, len: number, col: number[], style: string) => {
          const t = Math.min(1, len / Math.hypot(b.x - a.x, b.y - a.y));
          const x0 = sx(a.x);
          const y0 = sy(a.y);
          const x1 = sx(a.x + (b.x - a.x) * t);
          const y1 = sy(a.y + (b.y - a.y) * t);
          const n = Math.hypot(x1 - x0, y1 - y0);
          const ux = (x1 - x0) / n;
          const uy = (y1 - y0) / n;
          g.lineWidth = 0.8;
          if (style === 'taper') {
            // a thin wedge, widest where it leaves the verse
            const w = 0.9;
            g.fillStyle = rgba(col, 0.95);
            g.beginPath();
            g.moveTo(x0 - uy * w, y0 + ux * w);
            g.lineTo(x1, y1);
            g.lineTo(x0 + uy * w, y0 - ux * w);
            g.closePath();
            g.fill();
            return;
          }
          if (style === 'fade' || style === 'bright-tip') {
            const gr = g.createLinearGradient(x0, y0, x1, y1);
            gr.addColorStop(0, rgba(col, style === 'fade' ? 0.95 : 0.1));
            gr.addColorStop(1, rgba(col, style === 'fade' ? 0.05 : 1));
            g.strokeStyle = gr;
          } else g.strokeStyle = rgba(col, 0.9);
          g.beginPath();
          g.moveTo(x0, y0);
          g.lineTo(x1, y1);
          g.stroke();
          if (style === 'arrowhead') {
            // two barbs, each a quarter of the pointer's length
            const h = n * 0.25;
            const cos = Math.cos(0.5);
            const sin = Math.sin(0.5);
            g.beginPath();
            g.moveTo(x1 - h * (ux * cos - uy * sin), y1 - h * (uy * cos + ux * sin));
            g.lineTo(x1, y1);
            g.lineTo(x1 - h * (ux * cos + uy * sin), y1 - h * (uy * cos - ux * sin));
            g.stroke();
          }
        };
        // by step: same chapter, same book, same section, another section
        const LENGTH = [5, 5, 10, 20];
        g.lineCap = 'round';
        // nearest steps first, so the far lines lie on top
        for (const step of [0, 1, 2, 3]) {
          for (const [i, v] of V.entries()) {
            for (const [o, , s] of v.links) {
              if (s !== step) continue;
              const w = V[o];
              if (mode.startsWith('10-14-')) {
                styled(v, w, s === 3 ? 14 : 10, S[s], mode.slice(6));
                continue;
              }
              if (mode.startsWith('full-length-')) {
                g.lineWidth = 0.6;
                g.strokeStyle = rgba(S[s], 0.12);
                if (mode === 'full-length-curved') arc(v, w);
                else pointer(v, w);
                continue;
              }
              if (mode === 'brushed' && isBrushed.has(i)) continue;
              g.lineWidth = 0.8;
              g.strokeStyle = rgba(S[s], mode === 'brushed' ? 0.5 : 0.9);
              pointer(v, w, mode.startsWith('constant-') ? Number(mode.slice(9)) : LENGTH[s]);
            }
          }
        }
        if (mode === 'brushed') {
          for (const i of brushed) {
            for (const [o, , s] of V[i].links) {
              g.lineWidth = 1;
              g.strokeStyle = rgba(S[s], 1);
              pointer(V[i], V[o]);
            }
          }
        }
        return c.toDataURL('image/png');
      },
      { V, S, frame, width, mode, brushed },
    );
    const f = `${OUT}${view}-${mode}.png`;
    writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    sheet.push(f);
  }
  const html = `<body style="margin:0;background:#111;color:#ddd;font:22px sans-serif">${sheet
    .map(
      (f, i) =>
        `<div style="padding:8px 12px">${modes[i]}${modes[i] === 'brushed' ? ' — ' + label : ''}</div><img style="display:block;width:100%" src="file://${f}">`,
    )
    .join('')}</body>`;
  writeFileSync(`${OUT}sheet-${view}.html`, html);
  const p = await browser.newPage();
  await p.setViewportSize({ width, height: 800 });
  await p.goto(`file://${OUT}sheet-${view}.html`);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
  await p.screenshot({ path: `${OUT}sheet-${view}.png`, fullPage: true });
  files.push(...sheet, `${OUT}sheet-${view}.png`);
}
await browser.close();
console.log(files.join('\n'));
