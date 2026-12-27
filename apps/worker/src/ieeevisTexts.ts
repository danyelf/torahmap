// The IEEE VIS papers' text, which stays out of git, served from an R2 bucket at one path.

import { IEEEVIS } from '@torahmap/site';
import { hasCopy } from './etag.ts';

/** The part of an R2 object the Worker sends on. */
interface StoredText {
  body: ReadableStream;
  httpEtag: string;
}

export interface TextsBucket {
  get(key: string): Promise<StoredText | null>;
}

const TEXTS_KEY = 'p.bin';
/** Where the VIS map asks for the papers' text; the bucket holds it under TEXTS_KEY. */
export const IEEEVIS_TEXTS_PATH = `/data/${IEEEVIS.dataDir}/${TEXTS_KEY}`;

/** The papers' text from the bucket, revalidated on every use as the static files are. */
export async function ieeevisTexts(request: Request, bucket: TextsBucket): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return new Response(null, { status: 405 });
  const stored = await bucket.get(TEXTS_KEY);
  if (!stored) return new Response(null, { status: 404 });
  const headers = new Headers({
    'Content-Type': 'application/octet-stream',
    ETag: stored.httpEtag,
    'Cache-Control': 'public, max-age=0, must-revalidate',
  });
  if (hasCopy(request, stored.httpEtag)) {
    await stored.body.cancel();
    return new Response(null, { status: 304, headers });
  }
  if (request.method === 'HEAD') {
    await stored.body.cancel();
    return new Response(null, { headers });
  }
  return new Response(stored.body, { headers });
}
