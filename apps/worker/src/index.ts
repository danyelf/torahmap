// The site's Worker. It owns /api/event, which writes one Analytics Engine data point, and the
// Tanakh's page, whose tags name the link asked for. The site's root is the welcome page; a link there
// that names a view is the Tanakh's, and redirects. Each text's page is served at the root of its hosts,
// and a page asked for on the wrong host redirects to its own. The IEEE VIS papers' text comes from a
// bucket (ieeevisTexts.ts). Every other path is served as a static file.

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
import { readLink, writeLink, linkKind, type LinkKind, type UrlState } from '@torahmap/link';
import { LINK_KEYS, overlayName, pictureFile } from '@torahmap/overlay-catalog';
import { folderOf, hostedUrl, ORIGIN, TANAKH, TEXT_PAGES, type TextPage } from '@torahmap/site';
import { describeLink } from '@torahmap/site/tanakh';
import { rewritePage, type PageTags } from './page.ts';
import { previewFetcher } from './fetchers.ts';
import { browserName } from './browser.ts';
import { IEEEVIS_TEXTS_PATH, ieeevisTexts, type TextsBucket } from './ieeevisTexts.ts';

interface EventsDataset {
  writeDataPoint(point: DataPoint): void;
}

interface Env {
  TORAHMAP_EVENTS: EventsDataset;
  IEEEVIS_TEXTS: TextsBucket;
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

/** The finished picture of a link's view, or undefined for a view the build made none of. */
async function pictureOf(link: UrlState, url: URL, env: Env): Promise<PageTags['image']> {
  const file = pictureFile(link);
  if (!file) return undefined;
  const image = new URL(file, url.origin);
  const found = await env.ASSETS.fetch(new Request(image, { method: 'HEAD' })).catch((error) => {
    // The page still names the link.
    console.error('pictureOf:', error);
    return null;
  });
  if (!found?.ok) return undefined;
  return { url: image.href, alt: `The ${overlayName(link.overlay!)} overlay on the whole Tanakh` };
}

/** The site's root: the welcome page, or for a link that names a view, a redirect to the Tanakh's map. */
async function rootPage(request: Request, url: URL, env: Env): Promise<Response> {
  if (linkKind(readLink(url.search, LINK_KEYS)) !== 'nothing') {
    const view = hostedUrl(TANAKH, url.search, url.hostname === SITE_HOST);
    return Response.redirect(new URL(view, url).href, 302);
  }
  recordPreview('nothing', request, url, env);
  return env.ASSETS.fetch(request);
}

/** Counts a chat app's fetch of a link, for its preview. */
function recordPreview(what: LinkKind, request: Request, url: URL, env: Env): void {
  const fetcher = previewFetcher(request.headers.get('User-Agent') ?? '');
  if (fetcher) writeWorkerEvent('link_preview', { fetcher, what }, request, url, env);
}

/**
 * The Tanakh's page, naming the view its link does. Everyone gets the same page for a link: fetchers
 * cannot all be known by name, and one that varied by reader would mislead caches.
 */
async function linkPage(request: Request, url: URL, env: Env): Promise<Response> {
  const link = readLink(url.search, LINK_KEYS);
  const what = linkKind(link);
  recordPreview(what, request, url, env);
  const built = new URL(`${TANAKH.path}${url.search}`, url);
  if (what === 'nothing') return env.ASSETS.fetch(new Request(built, request));

  // Without the reader's If-None-Match: a 304 would leave it the built page, naming no view.
  const response = await env.ASSETS.fetch(new Request(built));
  const contentType = response.headers.get('Content-Type') ?? '';
  if (response.status !== 200 || !contentType.startsWith('text/html')) return response;

  const html = await response.text();
  // A rewrite that no longer matches map.html serves the page unchanged; page.test.ts guards that.
  try {
    const { title, description } = describeLink(link);
    // The link as the app reads it, so tracking keys such as fbclid are dropped.
    const canonical = new URL(writeLink(link, LINK_KEYS), `${url.origin}${url.pathname}`).href;
    const image = await pictureOf(link, url, env);
    const body = rewritePage(html, { title, description, url: canonical, image });

    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    // It is the built page's; this one is too small to need its own.
    headers.delete('ETag');
    return new Response(body, { status: response.status, headers });
  } catch (error) {
    console.error('linkPage: falling back to the page as fetched', error);
    const message = errorMessage(error);
    writeWorkerEvent('worker_error', { source: 'linkPage', message }, request, url, env);
    return new Response(html, { status: response.status, headers: response.headers });
  }
}

// TextPage in @torahmap/site says which host each page belongs to.
const SITE_HOST = new URL(ORIGIN).hostname;
const PAGES: readonly TextPage[] = TEXT_PAGES;
const OWN_HOST_PAGES = PAGES.filter((page) => page.ownHost);
const OTHER_PAGES = PAGES.filter((page) => !page.ownHost).map(folderOf);

const within = (pathname: string, folder: string) =>
  pathname === folder || pathname.startsWith(`${folder}/`);

/**
 * The folder of another text's page that sent an event, as /talmud, or null. Such a page is also
 * served from the site's own host, whose rows are the welcome page's; the folder, added to the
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
  const home = OWN_HOST_PAGES.find((page) => page.hosts.includes(hostname));
  if (home) {
    if (OTHER_PAGES.some((folder) => within(pathname, folder)))
      return `https://${SITE_HOST}${pathname}${search}`;
    if (within(pathname, folderOf(home))) return `https://${hostname}/${search}`;
  }
  if (home || hostname === SITE_HOST) {
    const away = OWN_HOST_PAGES.find((page) => within(pathname, folderOf(page)));
    if (away) return `https://${away.hosts[0]}/${search}`;
  }
  return null;
}

/** The page a host serves at its root, or null for any other host. */
function hostPage(url: URL): string | null {
  const page = PAGES.find((p) => p.hosts.includes(url.hostname));
  return page?.path ?? null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/event') return handleEvent(request, url, env);
    if (url.pathname === IEEEVIS_TEXTS_PATH) return ieeevisTexts(request, env.IEEEVIS_TEXTS);
    const moved = movedTo(url);
    if (moved) return Response.redirect(moved, 302);
    const page = url.pathname === '/' ? hostPage(url) : url.pathname;
    if (request.method === 'GET') {
      if (page === null) return rootPage(request, url, env);
      if (page === TANAKH.path) return linkPage(request, url, env);
    }
    if (page && page !== url.pathname)
      return env.ASSETS.fetch(new Request(new URL(page, url), request));
    return env.ASSETS.fetch(request);
  },
};
