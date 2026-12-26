// The siddur's service, as the layout tests find their places in it.

import { readLink } from '@torahmap/liturgy/animated/link.ts';
import { SERVICE_FILE, stopsOf, type ServiceFile } from '@torahmap/liturgy/animated/service.ts';
import { readData } from './lines.ts';

/** The service a link with none named plays. */
export const readService = (): ServiceFile =>
  readData(SERVICE_FILE(readLink('').service)) as ServiceFile;

/** The stop at the place that starts at `verse`, found anew when the service is regenerated. */
export function stopAt(verse: string): number {
  const at = stopsOf(readService()).findIndex(({ place }) => place.verses[0] === verse);
  if (at < 0) throw new Error(`No place in the service starts at ${verse}`);
  return at;
}
