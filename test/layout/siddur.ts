// The siddur's service, as the layout tests find their places in it.

import { readFileSync } from 'node:fs';
import { stopsOf } from '@torahmap/siddur/hops.ts';
import { readLink } from '@torahmap/siddur/link.ts';
import { SERVICE_FILE, type ServiceFile } from '@torahmap/siddur/service.ts';

/** The service a link with none named plays. */
export const readService = (): ServiceFile =>
  JSON.parse(
    readFileSync(
      new URL(`../../public/data/${SERVICE_FILE(readLink('').service)}`, import.meta.url),
      'utf8',
    ),
  ) as ServiceFile;

/** The stop at the place that starts at `verse`, found anew when the service is regenerated. */
export function stopAt(verse: string): number {
  const at = stopsOf(readService()).findIndex(({ place }) => place.verses[0] === verse);
  if (at < 0) throw new Error(`No place in the service starts at ${verse}`);
  return at;
}
