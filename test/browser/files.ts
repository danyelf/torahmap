// The data files the cases hold back, by the names the app gives them.
import { STRUCTURE_FILE, TEXTS_FILE } from '@torahmap/tanakh/verseTexts.ts';
import { DICTIONARY_FILES, SEARCH_FILES } from '@torahmap/tanakh/search/data.ts';
import { HAFTARAH_FILES } from '@torahmap/tanakh/overlays/haftarah/readings.ts';
import { ECHOES_FILE } from '@torahmap/tanakh/overlays/echoes/data.ts';
import { ANIMATIONS } from '@torahmap/liturgy/animated/animations.ts';
import { SERVICE_FILE } from '@torahmap/liturgy/animated/service.ts';
import { VERSES_FILE } from '@torahmap/liturgy/data.ts';
import { VERSES_FILE as TALMUD_VERSES_FILE } from '@torahmap/talmud/verses.ts';
import { TEXT_DATING_FILE } from '@torahmap/tanakh/overlays/text-dating/data.ts';

export { TEXTS_FILE };
export const DICTIONARY = Object.values(DICTIONARY_FILES);
/** The files search requires but the structure, which the map draws from. */
export const SEARCH_REQUIRED = Object.values(SEARCH_FILES).flatMap((file) =>
  typeof file === 'string' && file !== STRUCTURE_FILE ? [file] : [],
);
export const LEXICON = DICTIONARY_FILES.lexicon;
export const PARSE = SEARCH_FILES.parse.optional;
export const ALIGNMENT = SEARCH_FILES.alignment.optional;
// As apps/tanakh/src/overlays/references.ts names it; that module imports CSS, which
// Playwright cannot load.
export const COMMENTARY = 'overlays/commentary/counts.json';
const HAFTARAH = HAFTARAH_FILES.mappings;
/** Every file but the structure. */
export const EVERYTHING = [
  TEXTS_FILE,
  ...DICTIONARY,
  PARSE,
  ALIGNMENT,
  COMMENTARY,
  HAFTARAH,
  ECHOES_FILE,
  TEXT_DATING_FILE,
  VERSES_FILE,
  TALMUD_VERSES_FILE,
  ...ANIMATIONS.map(({ slug }) => SERVICE_FILE(slug)),
];
