// How wide the service's words are in the phone's Hebrew font, by Inkscape, into widths.json.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/liturgy/animated/service.ts';
const dir = import.meta.dirname;
const file: ServiceFile = JSON.parse(
  readFileSync(`public/data/${SERVICE_FILE('shabbat-morning')}`, 'utf8'),
);
const words = [...new Set(file.text.flatMap(({ words }) => words))];
console.log(words.length, words.slice(0, 5));
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
writeFileSync(
  `${dir}/m.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000">${words.map((w, i) => `<text id="w${i}" x="0" y="100" font-family="Times New Roman" font-size="100">${esc(w)}</text>`).join('')}</svg>`,
);
const out = execFileSync('inkscape', ['--query-all', `${dir}/m.svg`], {
  encoding: 'utf8',
  maxBuffer: 1e8,
  stdio: ['ignore', 'pipe', 'ignore'],
});
const widths: Record<string, number> = {};
for (const l of out.split('\n')) {
  const [id, , , w] = l.split(',');
  if (/^w\d+$/.test(id)) widths[words[+id.slice(1)]] = Number(w) / 100;
}
writeFileSync(`${dir}/widths.json`, JSON.stringify(widths));
console.log(Object.keys(widths).length);
