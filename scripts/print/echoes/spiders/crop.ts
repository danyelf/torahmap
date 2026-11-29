// Sets the same two regions of each zoom-view direction sketch side by side, labelled, so the hints
// of direction compare at a glance. Run render.ts first; writes crops-direction.png beside its output.
//
//   node scripts/print/echoes/spiders/crop.ts

import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const OUT = `${process.cwd()}/scripts/print/out/spiders/`;
const STYLES = ['plain', 'taper', 'fade', 'bright-tip', 'arrowhead'];
// Isaiah 36's rows (left) and the busy part of II Kings (right) in the 1800 px zoom view.
const REGIONS = [
  { name: 'Isaiah 36', margin: '-930px 0 0 -40px' },
  { name: 'II Kings', margin: '-330px 0 0 -920px' },
];

const cells = STYLES.flatMap((style) =>
  REGIONS.map(
    ({ name, margin }) =>
      `<div><div style="padding:6px">${style}: ${name}</div><div style="width:880px;height:300px;overflow:hidden"><img src="file://${OUT}zoom-10-14-${style}.png" style="margin:${margin}"></div></div>`,
  ),
);
const html = `<body style="margin:0;background:#111;color:#ddd;font:20px sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:8px">${cells.join('')}</body>`;
writeFileSync(`${OUT}crops.html`, html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setViewportSize({ width: 1776, height: 800 });
await page.goto(`file://${OUT}crops.html`);
await page.waitForFunction(() => [...document.images].every((i) => i.complete));
await page.screenshot({ path: `${OUT}crops-direction.png`, fullPage: true });
await browser.close();
console.log(`${OUT}crops-direction.png`);
