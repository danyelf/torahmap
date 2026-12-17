/**
 * Only content words count when an alignment is scored: whether "of" goes with "land" or with
 * "Egypt" is a matter of taste, and moving "land" to the wrong Hebrew word is an error.
 */

const FUNCTION_WORDS = new Set(
  (
    'a an the and or but nor so then when if as that which who whom what this these those there ' +
    'of to in on at by for from with into upon unto over up out off about against toward among ' +
    'i me my you your he him his she her it its we us our they them their one ' +
    'is are was were be been being am has have had do does did will shall would should may might can could ' +
    'not no o oh now lo'
  ).split(' '),
);

export const isContentWord = (word: string) => !FUNCTION_WORDS.has(word.toLowerCase());

/** The content words among `numbers`, as a sorted list to compare answers by. */
export const contentOf = (english: string[], numbers: number[]) =>
  numbers
    .filter((w) => isContentWord(english[w]))
    .sort((a, b) => a - b)
    .join();
