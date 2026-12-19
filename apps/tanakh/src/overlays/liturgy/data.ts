// The Liturgy overlay's file: the lines of the Shabbat morning service that quote the Tanakh, in
// the order they are said. Free of the page, so the script that writes the file can use it too.

export const LITURGY_FILE = 'overlays/liturgy/shabbat-morning.json';

export interface LiturgyLine {
  /** Its place in `parts`. */
  part: number;
  section: string;
  /** Its number within the section, as Sefaria numbers it. */
  line: number;
  /** Its first words in Hebrew, "" where the siddur text lacks the line. */
  opening: string;
  /** The verse ids it quotes, in the Tanakh's order. */
  verses: string[];
}

export interface LiturgyFile {
  /** The parts of the service, in order. */
  parts: string[];
  lines: LiturgyLine[];
}
