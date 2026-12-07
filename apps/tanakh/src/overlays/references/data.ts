// The shape of the references data file: link counts from Sefaria, by verse.

export interface VerseReferences {
  total: number;
  categories: Record<string, number>;
  /** Which of `COMMENTATORS` comment on the verse; absent when none do. */
  commentators?: string[];
  /** Each of `COMMENTATORS` citing the verse while writing on another; absent when none do. */
  citedBy?: Record<string, CitedBy>;
}

interface CitedBy {
  /** The title Sefaria's panel gives the text with the most of them. */
  text: string;
  /** Each comment citing the verse, by its reference: "Ibn Ezra on Exodus 2:2:3". */
  from: string[];
}

/** { [book]: { [chapter]: { [verse]: VerseReferences } } } */
export type ReferenceCounts = Record<string, Record<string, Record<string, VerseReferences>>>;

export interface ReferencesData {
  counts: ReferenceCounts;
}
