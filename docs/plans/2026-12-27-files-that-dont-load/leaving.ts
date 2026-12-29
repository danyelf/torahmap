// What each browser does to downloads in flight when the reader leaves: the order of the page's own
// leaving events and the downloads' failures, as beacons deliver them. Run:
//   PLAYWRIGHT_BROWSERS_PATH=<dir> node docs/plans/2026-12-27-files-that-dont-load/leaving.ts
import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { chromium, firefox, webkit, type Browser, type Page } from 'playwright';

const PAGE = `<!doctype html><title>x</title><script>
let n = 0;
const run = encodeURIComponent(new URLSearchParams(location.search).get('run'));
const say = (what) => navigator.sendBeacon('/beacon?run=' + run, JSON.stringify([++n, what, document.visibilityState]));
addEventListener('beforeunload', () => say('beforeunload'));
addEventListener('pagehide', (e) => say('pagehide' + (e.persisted ? ' (kept for Back)' : '')));
document.addEventListener('visibilitychange', () => say('visibilitychange'));
fetch('/no-answer?run=' + run).then(() => say('answer?'), (e) => say('FAIL before headers: ' + e));
fetch('/half?run=' + run).then((r) => r.json()).then(() => say('whole?'), (e) => say('FAIL mid-body: ' + e));
</script>`;

const heard = new Map<string, [number, string, string][]>();
const held = new Map<string, ServerResponse[]>();
const drop = (run: string) => held.get(run)?.forEach((res) => res.destroy());
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const run = url.searchParams.get('run') ?? '';
  const hold = () => held.set(run, [...(held.get(run) ?? []), res]);
  if (url.pathname === '/beacon') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      heard.set(run, [...(heard.get(run) ?? []), JSON.parse(body)]);
      res.end();
    });
  } else if (url.pathname === '/no-answer') {
    hold();
  } else if (url.pathname === '/half') {
    hold();
    res.writeHead(200, { 'content-type': 'application/json', 'content-length': '100000' });
    res.write('[' + '1,'.repeat(2000));
  } else {
    const html = url.pathname === '/page' ? PAGE : '<title>elsewhere</title>elsewhere';
    const send = () => res.writeHead(200, { 'content-type': 'text/html' }).end(html);
    if (url.pathname === '/slow') setTimeout(send, 1500);
    else send();
  }
});
await new Promise<void>((done) => server.listen(0, done));
const port = (server.address() as AddressInfo).port;
const here = `http://localhost:${port}`;
const elsewhere = `http://127.0.0.1:${port}`;

const go = (url: string) => (page: Page) =>
  page.evaluate((u) => void (location.href = u), url).then(() => page.waitForURL(url));
const ways: Record<string, (page: Page, run: string) => Promise<unknown>> = {
  'link, same site': go(`${here}/fast`),
  'link, other site': go(`${elsewhere}/fast`),
  'link, slow to answer': go(`${elsewhere}/slow`),
  reload: (page) => page.reload(),
  'close the tab': (page) => page.close({ runBeforeUnload: true }),
  'connection drops, page stays': async (_page, run) => drop(run),
};

async function tryWay(browser: Browser, name: string, way: string): Promise<string[]> {
  const lines: string[] = [];
  for (let i = 1; i <= 3; i++) {
    const run = `${name}/${way}/${i}`;
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${here}/page?run=${encodeURIComponent(run)}`);
    await page.waitForTimeout(400);
    await ways[way](page, run);
    await new Promise((done) => setTimeout(done, 800));
    const events = (heard.get(run) ?? []).sort((a, b) => a[0] - b[0]);
    const order = events.map(([n, what, state]) => `${n} ${what} [${state}]`).join(' > ');
    lines.push(`${way} #${i}: ${order || 'nothing heard'}`);
    drop(run);
    await context.close();
  }
  return lines;
}

await Promise.all(
  [chromium, firefox, webkit].map(async (type) => {
    const browser = await type.launch();
    const lines = await Promise.all(
      Object.keys(ways).map((way) => tryWay(browser, type.name(), way)),
    );
    console.log(`\n== ${type.name()} ${browser.version()}\n${lines.flat().join('\n')}`);
    await browser.close();
  }),
);
server.close();
