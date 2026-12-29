// @vitest-environment node
// Node, because happy-dom enforces the browser rule that a page cannot set Origin or User-Agent.
import { describe, expect, it, vi } from 'vitest';
import * as pageModule from '../src/page.ts';
import worker from '../src/index.ts';
import { columns, type DataPoint } from '@torahmap/telemetry';

type StoredText = { body: ReadableStream; httpEtag: string };

function env() {
  return {
    TORAHMAP_EVENTS: { writeDataPoint: vi.fn() },
    IEEEVIS_TEXTS: { get: vi.fn(async (_key: string): Promise<StoredText | null> => null) },
    ASSETS: { fetch: vi.fn(async (_request: Request) => new Response('asset', { status: 404 })) },
  };
}

function post(body: string, headers: Record<string, string> = {}) {
  return new Request('https://torahmap.org/api/event', {
    method: 'POST',
    body,
    headers: {
      Origin: 'https://torahmap.org',
      'User-Agent': 'Mozilla/5.0 (iPhone) Mobile',
      ...headers,
    },
  });
}

const valid = JSON.stringify({
  event: 'story_exit',
  visit: 'v1',
  mode: 'story',
  fields: { stop_id: 'sinai', stop_number: 4, how: 'fold', story: 'tour' },
});

describe('telemetry worker', () => {
  it('writes an accepted event and answers 204', async () => {
    const e = env();
    const response = await worker.fetch(post(valid), e);
    expect(response.status).toBe(204);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).toHaveBeenCalledWith({
      indexes: ['v1'],
      blobs: ['story_exit', 'story', '', 'mobile', 'torahmap.org', 'sinai', 'fold', 'tour'],
      doubles: [4],
    });
  });

  it("records an error's browser from the request, not from the page", async () => {
    const e = env();
    const body = JSON.stringify({
      event: 'error',
      visit: 'v1',
      mode: 'reader',
      fields: { source: 'main', message: 'boom', browser: 'made up' },
    });
    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; rv:131.0) Gecko/20100101 Firefox/131.0';
    await worker.fetch(post(body, { 'User-Agent': userAgent }), e);
    const point: DataPoint = e.TORAHMAP_EVENTS.writeDataPoint.mock.calls[0][0];
    expect(point.blobs[columns('error').blobs.indexOf('browser')]).toBe('Firefox 131 Windows');
  });

  it('takes the host from the request URL when the Origin matches it', async () => {
    const e = env();
    const previewUrl = 'https://telemetry-torahmap.example.workers.dev/api/event';
    const request = new Request(previewUrl, {
      method: 'POST',
      body: valid,
      headers: {
        Origin: 'https://telemetry-torahmap.example.workers.dev',
        'User-Agent': 'Mozilla/5.0 (iPhone) Mobile',
      },
    });
    const response = await worker.fetch(request, e);
    expect(response.status).toBe(204);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).toHaveBeenCalledWith({
      indexes: ['v1'],
      blobs: [
        'story_exit',
        'story',
        '',
        'mobile',
        'telemetry-torahmap.example.workers.dev',
        'sinai',
        'fold',
        'tour',
      ],
      doubles: [4],
    });
  });

  it("adds a text page's folder to the host when the page was served from the site's host", async () => {
    const e = env();
    await worker.fetch(post(valid, { Referer: 'https://torahmap.org/talmud/?story=tour' }), e);
    await worker.fetch(post(valid, { Referer: 'https://torahmap.org/' }), e);
    await worker.fetch(post(valid, { Referer: 'https://elsewhere.example/talmud/' }), e);
    const hosts = vi.mocked(e.TORAHMAP_EVENTS.writeDataPoint).mock.calls.map(([p]) => p.blobs[4]);
    expect(hosts).toEqual(['torahmap.org/talmud', 'torahmap.org', 'torahmap.org']);
  });

  it('rejects a mismatched Origin in either direction', async () => {
    const e = env();
    const toSite = new Request('https://torahmap.org/api/event', {
      method: 'POST',
      body: valid,
      headers: { Origin: 'https://telemetry-torahmap.example.workers.dev' },
    });
    const toPreview = new Request('https://telemetry-torahmap.example.workers.dev/api/event', {
      method: 'POST',
      body: valid,
      headers: { Origin: 'https://torahmap.org' },
    });
    expect((await worker.fetch(toSite, e)).status).toBe(403);
    expect((await worker.fetch(toPreview, e)).status).toBe(403);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).not.toHaveBeenCalled();
  });

  it('ignores a host claimed in the payload', async () => {
    const e = env();
    const spoofed = JSON.stringify({
      event: 'story_exit',
      visit: 'v1',
      mode: 'story',
      host: 'evil.example',
      fields: { stop_id: 'sinai', stop_number: 4, how: 'fold', story: 'tour' },
    });
    const response = await worker.fetch(post(spoofed), e);
    expect(response.status).toBe(204);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).toHaveBeenCalledWith({
      indexes: ['v1'],
      blobs: ['story_exit', 'story', '', 'mobile', 'torahmap.org', 'sinai', 'fold', 'tour'],
      doubles: [4],
    });
  });

  it('writes nothing for an oversized body, bad JSON or an unknown event', async () => {
    const e = env();
    expect((await worker.fetch(post('x'.repeat(3000)), e)).status).toBe(413);
    expect((await worker.fetch(post('{not json'), e)).status).toBe(400);
    expect(
      (await worker.fetch(post('{"event":"nope","visit":"v","mode":"story"}'), e)).status,
    ).toBe(400);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).not.toHaveBeenCalled();
  });

  it('rejects an oversized body by its Content-Length header, without reading it', async () => {
    const e = env();
    const response = await worker.fetch(post('x', { 'Content-Length': String(3000) }), e);
    expect(response.status).toBe(413);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).not.toHaveBeenCalled();
  });

  it('measures the body in bytes, not characters', async () => {
    const e = env();
    // Each 'א' is one UTF-16 code unit but two UTF-8 bytes, so this body is
    // under 2048 characters but over 2048 bytes.
    const body = JSON.stringify({
      event: 'story_return',
      visit: 'v1',
      mode: 'story',
      fields: { s: 'א'.repeat(1100) },
    });
    expect(body.length).toBeLessThan(2048);
    const response = await worker.fetch(post(body), e);
    expect(response.status).toBe(413);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).not.toHaveBeenCalled();
  });

  it('refuses a GET on the endpoint and hands other paths to the static assets', async () => {
    const e = env();
    expect((await worker.fetch(new Request('https://torahmap.org/api/event'), e)).status).toBe(405);
    await worker.fetch(new Request('https://torahmap.org/missing'), e);
    expect(e.ASSETS.fetch).toHaveBeenCalled();
  });
});

const slack = { 'User-Agent': 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)' };

function page(url: string, headers: Record<string, string> = {}) {
  return new Request(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh)', ...headers } });
}
function envWithIndex(
  html = '<title>Torahmap</title><meta property="og:title" content="Torahmap" /><meta property="og:url" content="https://torahmap.org/" />',
) {
  const e = env();
  e.ASSETS.fetch = vi.fn(
    async () => new Response(html, { headers: { 'Content-Type': 'text/html', ETag: '"static"' } }),
  );
  return e;
}

describe('the Tanakh’s page', () => {
  const GENESIS = 'https://tanakh.torahmap.org/?verse=Genesis.12.1';

  it.each([
    ['a chat app', slack],
    ['a browser', {}],
    ['a fetcher nobody has heard of', { 'User-Agent': 'node' }],
  ])('names the link for %s', async (_, headers) => {
    const response = await worker.fetch(page(GENESIS, headers), envWithIndex());
    const html = await response.text();
    expect(html).toContain('<title>Genesis 12:1 · Torahmap</title>');
    expect(html).toContain('content="Genesis 12:1 · Torahmap"');
  });

  it('is the welcome page at the site’s root for a link that names nothing', async () => {
    const e = envWithIndex();
    const request = page('https://torahmap.org/?utm_source=x');
    const response = await worker.fetch(request, e);
    expect(e.ASSETS.fetch.mock.calls[0][0]).toBe(request);
    expect(response).toBe(await e.ASSETS.fetch.mock.results[0].value);
  });

  it('cannot be broken out of by what a link says', async () => {
    const search = encodeURIComponent('"><script x=');
    const response = await worker.fetch(
      page(`https://tanakh.torahmap.org/?search=${search}`),
      envWithIndex(),
    );
    const html = await response.text();
    expect(html).toContain('&quot;&gt;&lt;script x=');
    expect(html).not.toContain('<script');
  });

  it('is sent whole to a reader whose copy is the page as built', async () => {
    const e = envWithIndex();
    const response = await worker.fetch(page(GENESIS, { 'If-None-Match': '"static"' }), e);
    expect(e.ASSETS.fetch.mock.calls[0][0].headers.get('If-None-Match')).toBeNull();
    expect(response.headers.get('ETag')).toBeNull();
  });

  describe('its picture', () => {
    const CARD = '<meta property="og:image" content="card.jpg" />';
    /** The page's picture for a link, on a site with these pictures. */
    async function pictureFor(query: string, built: string[]): Promise<string | undefined> {
      const e = env();
      e.ASSETS.fetch = vi.fn(async (request: Request) => {
        const { pathname } = new URL(request.url);
        if (pathname === '/tanakh/')
          return new Response(CARD, { headers: { 'Content-Type': 'text/html' } });
        return new Response(null, { status: built.includes(pathname) ? 200 : 404 });
      });
      const response = await worker.fetch(page(`https://tanakh.torahmap.org/${query}`, slack), e);
      return (await response.text()).match(/content="([^"]*)"/)?.[1];
    }

    it('is the overlay’s, where the build made one', async () => {
      const file = '/link-pictures/text-dating.png';
      expect(await pictureFor('?overlay=text-dating', [file])).toBe(
        `https://tanakh.torahmap.org${file}`,
      );
    });

    it('stays the site’s card for a setting with no picture, and for a verse', async () => {
      expect(await pictureFor('?overlay=trop&trop=nonsense', [])).toBe('card.jpg');
      expect(await pictureFor('?verse=Genesis.1.1', [])).toBe('card.jpg');
    });
  });

  it('still names the link when looking for its picture fails', async () => {
    const e = envWithIndex();
    const site = e.ASSETS.fetch;
    e.ASSETS.fetch = vi.fn(async (request: Request) => {
      if (new URL(request.url).pathname !== '/tanakh/') throw new Error('no files');
      return site(request);
    });
    const response = await worker.fetch(
      page('https://tanakh.torahmap.org/?overlay=text-dating', slack),
      e,
    );
    expect(await response.text()).toContain(
      'content="https://tanakh.torahmap.org/?overlay=text-dating"',
    );
  });

  it('points og:url at the link as the app reads it', async () => {
    const response = await worker.fetch(
      page('https://tanakh.torahmap.org/?verse=Genesis.12.1&fbclid=abc&utm_source=x', slack),
      envWithIndex(),
    );
    expect(await response.text()).toContain(
      '<meta property="og:url" content="https://tanakh.torahmap.org/?verse=Genesis.12.1" />',
    );
  });

  it('keeps a stop without a story in og:url', async () => {
    const response = await worker.fetch(
      page('https://tanakh.torahmap.org/?stop=abraham_zoom', slack),
      envWithIndex(),
    );
    expect(await response.text()).toContain(
      '<meta property="og:url" content="https://tanakh.torahmap.org/?stop=abraham_zoom" />',
    );
  });

  it('passes through anything but a 200 HTML page', async () => {
    const e = env();
    const html = { 'Content-Type': 'text/html' };
    for (const answer of [
      new Response('<title>Down</title>', { status: 503, headers: html }),
      new Response('text', { headers: { 'Content-Type': 'text/plain' } }),
    ]) {
      e.ASSETS.fetch = vi.fn(async () => answer);
      expect(await worker.fetch(page(GENESIS, slack), e)).toBe(answer);
    }
  });

  it('has an old link to a view at the site’s root sent to it, whole', async () => {
    for (const query of ['?search=x', '?story=tour&stop=intro', '?verse=Genesis.12.1&fbclid=a']) {
      const live = await worker.fetch(page(`https://torahmap.org/${query}`), env());
      expect(live.status).toBe(302);
      expect(live.headers.get('Location')).toBe(`https://tanakh.torahmap.org/${query}`);
      const preview = 'https://pr-1-torahmap.example.workers.dev';
      const there = await worker.fetch(page(`${preview}/${query}`), env());
      expect(there.headers.get('Location')).toBe(`${preview}/tanakh/${query}`);
    }
  });

  it('moves from its path on every other host to its own', async () => {
    for (const host of ['torahmap.org', 'tanakh.torahmap.org', 'ieeevis.torahmap.org']) {
      const response = await worker.fetch(page(`https://${host}/tanakh/?verse=Genesis.1.1`), env());
      expect(response.headers.get('Location')).toBe(
        'https://tanakh.torahmap.org/?verse=Genesis.1.1',
      );
    }
  });

  it('names the link at its path on a preview', async () => {
    const link = 'https://pr-1-torahmap.example.workers.dev/tanakh/?verse=Genesis.12.1';
    const response = await worker.fetch(page(link), envWithIndex());
    const html = await response.text();
    expect(html).toContain('<title>Genesis 12:1 · Torahmap</title>');
    expect(html).toContain(`<meta property="og:url" content="${link}" />`);
  });

  it("serves a text's page at the root of its own subdomain", async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://talmud.torahmap.org/?at=Berakhot.2a', slack), e);
    expect(new URL(e.ASSETS.fetch.mock.calls[0][0].url).pathname).toBe('/talmud/');
    await worker.fetch(page('https://talmud.torahmap.org/data/talmud/a.json'), e);
    expect(new URL(e.ASSETS.fetch.mock.calls[1][0].url).pathname).toBe('/data/talmud/a.json');
  });

  it('serves the VIS map at the root of its own host, and leaves its files and the endpoint alone', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://ieeevis.torahmap.org/?search=graph', slack), e);
    expect(new URL(e.ASSETS.fetch.mock.calls[0][0].url).pathname).toBe('/ieeevis/');
    await worker.fetch(page('https://ieeevis.torahmap.org/data/ieeevis/structure.json'), e);
    expect(new URL(e.ASSETS.fetch.mock.calls[1][0].url).pathname).toBe(
      '/data/ieeevis/structure.json',
    );
    const event = post(valid, { Origin: 'https://ieeevis.torahmap.org' });
    const sent = new Request('https://ieeevis.torahmap.org/api/event', event);
    expect((await worker.fetch(sent, e)).status).toBe(204);
  });

  it("sends the other texts' pages to torahmap.org from the VIS host", async () => {
    for (const path of ['/talmud/', '/talmud/?at=Berakhot.2a', '/euaiact/']) {
      const response = await worker.fetch(page(`https://ieeevis.torahmap.org${path}`), env());
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe(`https://torahmap.org${path}`);
    }
  });

  it("sends the VIS page's old address to its host", async () => {
    for (const from of [
      'https://torahmap.org/ieeevis/?search=x',
      'https://ieeevis.torahmap.org/ieeevis/?search=x',
    ]) {
      const response = await worker.fetch(page(from), env());
      expect(response.headers.get('Location')).toBe('https://ieeevis.torahmap.org/?search=x');
    }
  });

  it('keeps serving the VIS map at its first host, under danyelfisher.info', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://ieeevis.danyelfisher.info/?search=graph', slack), e);
    expect(new URL(e.ASSETS.fetch.mock.calls[0][0].url).pathname).toBe('/ieeevis/');
    const response = await worker.fetch(
      page('https://ieeevis.danyelfisher.info/ieeevis/?search=x'),
      env(),
    );
    expect(response.headers.get('Location')).toBe('https://ieeevis.danyelfisher.info/?search=x');
    await worker.fetch(page('https://ieeevis.danyelfisher.info/data/ieeevis/structure.json'), e);
    expect(new URL(e.ASSETS.fetch.mock.calls[1][0].url).pathname).toBe(
      '/data/ieeevis/structure.json',
    );
    const event = post(valid, { Origin: 'https://ieeevis.danyelfisher.info' });
    const sent = new Request('https://ieeevis.danyelfisher.info/api/event', event);
    expect((await worker.fetch(sent, e)).status).toBe(204);
  });

  it('keeps a whole shared link when it moves a page', async () => {
    const query = '?overlay=people&at=3.1&people=Ann%20Lee&x=a%2Bb';
    const response = await worker.fetch(page(`https://torahmap.org/ieeevis/${query}`), env());
    expect(response.headers.get('Location')).toBe(`https://ieeevis.torahmap.org/${query}`);
  });

  it('leaves a preview’s /ieeevis/ page to the static files', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://pr-1-torahmap.example.workers.dev/ieeevis/'), e);
    expect(e.ASSETS.fetch).toHaveBeenCalledOnce();
  });

  it('serves the welcome page at the root of a preview whose name has another text in it', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://talmud-fix-torahmap.example.workers.dev/'), e);
    expect(new URL(e.ASSETS.fetch.mock.calls[0][0].url).pathname).toBe('/');
  });

  it('leaves other paths to the static files', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://torahmap.org/og-image.jpg', slack), e);
    expect(e.ASSETS.fetch).toHaveBeenCalledOnce();
  });

  it('falls back to the page as fetched if naming the link throws', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rewriteSpy = vi.spyOn(pageModule, 'rewritePage').mockImplementation(() => {
      throw new Error('boom');
    });
    const html = '<title>Torahmap</title><meta property="og:title" content="Torahmap" />';
    const e = envWithIndex(html);
    const response = await worker.fetch(
      page('https://tanakh.torahmap.org/?verse=Genesis.12.1', slack),
      e,
    );
    expect(await response.text()).toBe(html);
    expect(consoleError).toHaveBeenCalled();
    const { blobs } = e.TORAHMAP_EVENTS.writeDataPoint.mock.calls
      .map(([point]) => point as DataPoint)
      .find((p) => p.indexes[0] === 'worker_error')!;
    const column = (name: string) => blobs[columns('worker_error').blobs.indexOf(name)];
    expect(column('source')).toBe('linkPage');
    expect(column('message')).toBe('Error: boom');
    rewriteSpy.mockRestore();
    consoleError.mockRestore();
  });
});

describe('link_preview', () => {
  it('records a chat app fetching a view', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://tanakh.torahmap.org/?verse=Genesis.12.1', slack), e);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).toHaveBeenCalledWith({
      indexes: ['link_preview'],
      blobs: ['link_preview', '', '', 'desktop', 'tanakh.torahmap.org', 'slack', 'view'],
      doubles: [],
    });
  });

  it('records "nothing" for the bare page', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://torahmap.org/', slack), e);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).toHaveBeenCalledWith({
      indexes: ['link_preview'],
      blobs: ['link_preview', '', '', 'desktop', 'torahmap.org', 'slack', 'nothing'],
      doubles: [],
    });
  });

  it('records "stop" for a story link', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://tanakh.torahmap.org/?story=tour&stop=intro', slack), e);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).toHaveBeenCalledWith({
      indexes: ['link_preview'],
      blobs: ['link_preview', '', '', 'desktop', 'tanakh.torahmap.org', 'slack', 'stop'],
      doubles: [],
    });
  });

  it('writes nothing for an ordinary browser', async () => {
    const e = envWithIndex();
    await worker.fetch(page('https://tanakh.torahmap.org/?verse=Genesis.12.1'), e);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).not.toHaveBeenCalled();
  });

  it('records the fetch whatever the static files answered', async () => {
    const e = env();
    e.ASSETS.fetch = vi.fn(async () => new Response(null, { status: 404 }));
    const response = await worker.fetch(page('https://torahmap.org/', slack), e);
    expect(response.status).toBe(404);
    expect(e.TORAHMAP_EVENTS.writeDataPoint).toHaveBeenCalledWith({
      indexes: ['link_preview'],
      blobs: ['link_preview', '', '', 'desktop', 'torahmap.org', 'slack', 'nothing'],
      doubles: [],
    });
  });

  it('serves the page even if recording throws', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const e = envWithIndex();
    e.TORAHMAP_EVENTS.writeDataPoint = vi.fn(() => {
      throw new Error('boom');
    });
    const response = await worker.fetch(
      page('https://tanakh.torahmap.org/?verse=Genesis.12.1', slack),
      e,
    );
    expect(response.status).toBe(200);
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

describe("the VIS papers' text", () => {
  const stored = (): StoredText => ({
    body: new Response('bytes').body!,
    httpEtag: '"abc"',
  });
  const texts = (headers: Record<string, string> = {}, method = 'GET') =>
    new Request('https://torahmap.org/data/ieeevis/p.bin', { method, headers });

  it('is sent from the bucket, to be revalidated each time', async () => {
    const e = env();
    e.IEEEVIS_TEXTS.get.mockResolvedValue(stored());
    const response = await worker.fetch(texts(), e);
    expect(await response.text()).toBe('bytes');
    expect(response.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(response.headers.get('ETag')).toBe('"abc"');
    expect(response.headers.get('Cache-Control')).toContain('must-revalidate');
    expect(e.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it('answers 304 to a reader that has the current copy', async () => {
    const e = env();
    e.IEEEVIS_TEXTS.get.mockResolvedValue(stored());
    const response = await worker.fetch(texts({ 'If-None-Match': '"abc"' }), e);
    expect(response.status).toBe(304);
  });

  it('answers 404 while the bucket holds nothing', async () => {
    expect((await worker.fetch(texts(), env())).status).toBe(404);
  });

  it('is read only', async () => {
    expect((await worker.fetch(texts({}, 'POST'), env())).status).toBe(405);
  });

  it('leaves every other path to the static files', async () => {
    const e = env();
    await worker.fetch(new Request('https://torahmap.org/data/ieeevis/structure.json'), e);
    expect(e.IEEEVIS_TEXTS.get).not.toHaveBeenCalled();
    expect(e.ASSETS.fetch).toHaveBeenCalled();
  });
});
