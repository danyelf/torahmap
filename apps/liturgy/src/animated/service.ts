// An animated service's file: its lines that quote the Tanakh, in the order said. Free of the page,
// so the script that writes the file can use it too.

import { SIDDUR } from '@torahmap/site';

/** Under public/data/. */
export const SERVICE_FILE = (service: string) => `${SIDDUR.dataDir}/${service}.json`;

export interface Place {
  /** A run of consecutive verses of one chapter, in order; hops start and end at the first. */
  verses: string[];
  /** The line's Hebrew around this place's words, those from its verses marked. */
  words: string[];
  /** Indexes into `words`; none where the line's words are not the verse's own. */
  marked: number[];
  cutBefore: boolean;
  cutAfter: boolean;
}

export interface ServiceLine {
  /** Its place in `parts`. */
  part: number;
  section: string;
  /** In the order said. */
  places: Place[];
}

export interface ServiceFile {
  /** The parts of the service, in order. */
  parts: string[];
  lines: ServiceLine[];
}

/** A place of the service with the line it is said in. */
export interface Stop {
  line: number;
  place: Place;
}

/** Every place of the service, in order; a link names one by its number here. */
export const stopsOf = (file: ServiceFile): Stop[] =>
  file.lines.flatMap((line, i) => line.places.map((place) => ({ line: i, place })));
