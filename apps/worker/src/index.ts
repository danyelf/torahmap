// The site's Worker. It owns /api/event, which writes one Analytics Engine
// data point, and the page at /. A known chat app's preview fetcher gets that
// page with its tags naming the link asked for; anyone else gets the static
// page untouched, since a browser sets its own title and this keeps the page
// cacheable. The VIS map is served at the root of its own host, and the pages that belong to another host redirect to it. The IEEE VIS papers' text, which stays out of git, comes from an R2 bucket at one
// path. Every other path is served as a static file.

import {
  errorMessage,
  MAX_BODY_BYTES,
  toDataPoint,
  workerDataPoint,
  type DataPoint,
  type EventFields,
  type RequestContext,
  type WorkerEvent,
} from '@torahmap/telemetry';
import { readLink, writeLink, linkKind } from '@torahmap/link';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { ORIGIN } from '@torahmap/site';
import { describeLink } from '@torahmap/site/tanakh';
import { rewritePage } from './page.ts';
import { previewFetcher } from './fetchers.ts';
import { browserName } from './browser.ts';

interface EventsDataset {
  writeDataPoint(point: DataPoint): void;
}

/** The part of an R2 object the Worker sends on. */
interface StoredText {
  body: ReadableStream;
  httpEtag: string;
}

interface Env {
  TORAHMAP_EVENTS: EventsDataset;
  IEEEVIS_TEXTS: { get(key: string): Promise<StoredText | null> };
  ASSETS: { fetch(request: Request): Promise<Response> };
}

// Cloudflare attaches `cf` to incoming requests; the DOM Request type has no such field.
function requestContext(request: Request, url: URL): RequestContext {
  const country = (request as unknown as { cf?: { country?: string } }).cf?.country ?? '';
  const userAgent = request.headers.get('User-Agent') ?? '';
  const device = /Mobi|Android/i.test(userAgent) ? 'mobile' : 'desktop';
  return { country, device, host: url.hostname, browser: browserName(userAgent) };
}

async function handleEvent(request: Request, url: URL, env: Env): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 });

  // Reject by the declared size before reading the body, so an oversized
  // request never has to be buffered in full. The header can be absent or
  // wrong, so the byte count below still checks what was actually sent.
  const contentLength = Number(request.headers.get('Content-Length'));
  if (contentLength > MAX_BODY_BYTES) return new Response(null, { status: 413 });

  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400 });
  }

  const context = requestContext(request, url);
  const folder = pageFolder(request, url);
  const point = toDataPoint(
    payload,
    folder ? { ...context, host: `${context.host}${folder}` } : context,
  );
  if (!point) return new Response(null, { status: 400 });

  env.TORAHMAP_EVENTS.writeDataPoint(point);
  return new Response(null, { status: 204 });
}

/** Writes an event the Worker observes. Never throws: a failed write is only logged. */
function writeWorkerEvent<E extends WorkerEvent>(
  event: E,
  fields: EventFields<E>,
  request: Request,
  url: URL,
  env: Env,
): void {
  try {
    env.TORAHMAP_EVENTS.writeDataPoint(
      workerDataPoint(event, fields, requestContext(request, url)),
    );
  } catch (error) {
    console.error(`writing ${event}:`, error);
  }
}

async function linkPage(request: Request, url: URL, env: Env): Promise<Response> {
  const fetcher = previewFetcher(request.headers.get('User-Agent') ?? '');
  if (!fetcher) return env.ASSETS.fetch(request);

  const response = await env.ASSETS.fetch(request);
  const link = readLink(url.search, LINK_KEYS);

  // Recorded even when the static files return an error.
  writeWorkerEvent('link_preview', { fetcher, what: linkKind(link) }, request, url, env);

  const contentType = response.headers.get('Content-Type') ?? '';
  if (response.status !== 200 || !contentType.startsWith('text/html')) return response;

  const html = await response.text();
  // A rewrite that no longer matches index.html serves the page unchanged; page.test.ts guards that.
  try {
    const { title, description } = describeLink(link);
    // The link as the app reads it, so tracking keys such as fbclid are dropped.
    const canonical = new URL(writeLink(link, LINK_KEYS), url.origin).href;
    const body = rewritePage(html, { title, description, url: canonical });

    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    headers.delete('ETag');
    return new Response(body, { status: response.status, headers });
  } catch (error) {
    console.error('linkPage: falling back to the page as fetched', error);
    const message = errorMessage(error);
    writeWorkerEvent('worker_error', { source: 'linkPage', message }, request, url, env);
    return new Response(html, { status: response.status, headers: response.headers });
  }
}

/** Where the VIS map asks for the papers' text; the bucket holds it under TEXTS_KEY. */
const IEEEVIS_TEXTS_PATH = '/data/ieeevis/p.bin';
const TEXTS_KEY = IEEEVIS_TEXTS_PATH.slice(IEEEVIS_TEXTS_PATH.lastIndexOf('/') + 1);

/** The papers' text from the bucket, revalidated on every use as the static files are. */
async function ieeevisTexts(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return new Response(null, { status: 405 });
  const stored = await env.IEEEVIS_TEXTS.get(TEXTS_KEY);
  if (!stored) return new Response(null, { status: 404 });
  const headers = new Headers({
    'Content-Type': 'application/octet-stream',
    ETag: stored.httpEtag,
    'Cache-Control': 'public, max-age=0, must-revalidate',
  });
  if (request.headers.get('If-None-Match') === stored.httpEtag) {
    await stored.body.cancel();
    return new Response(null, { status: 304, headers });
  }
  if (request.method === 'HEAD') {
    await stored.body.cancel();
    return new Response(null, { headers });
  }
  return new Response(stored.body, { headers });
}

// The VIS map has a host of its own, where it is served at the root. The other texts' pages
// belong to torahmap.org, and the VIS page's own address there leads to its host. The map's
// first host, under danyelfisher.info, serves it too, so links to it keep working.
const VIS_HOST = 'ieeevis.torahmap.org';
const VIS_HOSTS = [VIS_HOST, 'ieeevis.danyelfisher.info'];
const SITE_HOST = new URL(ORIGIN).hostname;
const OTHER_PAGES = ['/talmud', '/euaiact'];
const VIS_PAGE = '/ieeevis';
// Each text's docs; the VIS map has none.
const DOCS = '/docs';

const within = (pathname: string, folder: string) =>
  pathname === folder || pathname.startsWith(`${folder}/`);

/**
 * The folder of another text's page that sent an event, as /talmud, or null. Such a page is also
 * served from the site's own host, where its rows would be the Tanakh's; the folder, added to the
 * host column, keeps them apart.
 */
function pageFolder(request: Request, url: URL): string | null {
  const referer = request.headers.get('Referer');
  if (!referer) return null;
  let from: URL;
  try {
    from = new URL(referer);
  } catch {
    return null;
  }
  if (from.origin !== url.origin) return null;
  return OTHER_PAGES.find((folder) => within(from.pathname, folder)) ?? null;
}

/** Where a page of the wrong host belongs, or null. Data, assets and the endpoint stay on every host. */
function movedTo(url: URL): string | null {
  const { hostname, pathname, search } = url;
  if (VIS_HOSTS.includes(hostname)) {
    if ([...OTHER_PAGES, DOCS].some((folder) => within(pathname, folder)))
      return `https://${SITE_HOST}${pathname}${search}`;
    if (within(pathname, VIS_PAGE)) return `https://${hostname}/${search}`;
  }
  if (hostname === SITE_HOST && within(pathname, VIS_PAGE)) return `https://${VIS_HOST}/${search}`;
  // Without the slash, the docs' relative links would resolve against the host's root.
  if (subdomainPage(url) && pathname === DOCS) return `https://${hostname}${DOCS}/${search}`;
  return null;
}

// Each named page is also served at the root of a subdomain of its own name, as
// talmud.torahmap.org for /talmud/, and its docs at /docs/ there; its other files
// come from the same paths on every host.
const SUBDOMAIN_PAGES = ['talmud', 'euaiact'];

/** The page's folder, as /talmud, if the host is a text's own subdomain. */
function subdomainPage(url: URL): string | null {
  const name = url.hostname.split('.')[0];
  return SUBDOMAIN_PAGES.includes(name) ? `/${name}` : null;
}

/** Where the static files hold what this host serves at the address, or null if at the address. */
function servedFrom(url: URL): string | null {
  if (VIS_HOSTS.includes(url.hostname)) return url.pathname === '/' ? `${VIS_PAGE}/` : null;
  const page = subdomainPage(url);
  if (!page) return null;
  if (url.pathname === '/') return `${page}/`;
  return within(url.pathname, DOCS) ? page + url.pathname : null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/event') return handleEvent(request, url, env);
    if (url.pathname === IEEEVIS_TEXTS_PATH) return ieeevisTexts(request, env);
    const moved = movedTo(url);
    if (moved) return Response.redirect(moved, 302);
    const page = servedFrom(url);
    if (page) return env.ASSETS.fetch(new Request(new URL(page, url), request));
    if (url.pathname === '/' && request.method === 'GET') return linkPage(request, url, env);
    return env.ASSETS.fetch(request);
  },
};
