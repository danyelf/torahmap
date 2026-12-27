// A page's ETag is the fingerprint a cache sends back to ask whether its copy is still good.

/** A page's fingerprint. Weak, since Cloudflare compresses the page on its way out. */
export async function etagOf(body: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
  const hex = [...new Uint8Array(hash, 0, 16)].map((byte) => byte.toString(16).padStart(2, '0'));
  return `W/"${hex.join('')}"`;
}

/** Whether the reader has the copy `etag` names. A reader may send several, each weak or strong. */
export function hasCopy(request: Request, etag: string): boolean {
  return request.headers.get('If-None-Match')?.includes(etag.replace(/^W\//, '')) ?? false;
}
