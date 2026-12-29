// An animated service's file: all that is said, and which of its lines quote the Tanakh. Free of the page,
// so the script that writes the file can use it too.

import { SIDDUR } from '@torahmap/site';

/** Under public/data/. */
export const SERVICE_FILE = (service: string) => `${SIDDUR.dataDir}/${service}.json`;

export interface Place {
  /** A run of consecutive verses of one chapter, in order; hops start and end at the first. */
  verses: string[];
  /** Where its quote starts, in the words of its line. */
  at: number;
  /** The words of its line that are from its verses; none where they are not the verses' own. */
  marked: number[];
}

/** A line of the service, whether or not it quotes anything. */
export interface TextLine {
  section: string;
  words: string[];
  /** The last word of each sentence in it. The last may go on into the next line. */
  ends: number[];
}

export interface ServiceLine {
  /** Its place in `parts`. */
  part: number;
  /** Its place in `text`. */
  text: number;
  /** In the order said. */
  places: Place[];
}

export interface ServiceFile {
  /** The parts of the service, in order. */
  parts: string[];
  /** All that is said, in order. */
  text: TextLine[];
  /** The lines that quote the Tanakh. */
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
