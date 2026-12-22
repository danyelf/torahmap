// Where a commentator cites a verse from: the comment, and the verse that comment is on.

import { memoByValueAndKey, sefariaUrl } from '@torahmap/utils';
import { verseId } from '@torahmap/link/tanakh';
import { readingOrder } from '../../books.ts';
import type { TanakhIdentity } from '../../types.ts';
import type { ReferencesData } from './data.ts';

/** A comment, read from its reference as Sefaria writes it: "Ibn Ezra on Exodus 2:2:3". */
export interface Comment {
  /** The work: "Ibn Ezra on Exodus", "Abarbanel on Torah, Exodus". */
  work: string;
  /** Where in the Tanakh it is: "Exodus 2:2", or for a comment on no verse "Genesis, Introduction 19". */
  place: string;
  /** The id of the verse it is on; null when it is on no one verse. */
  verse: string | null;
  url: string;
}

const NUMBERED = /^(.*) (\d[\d:-]*)$/;
const VERSE = /^(\d+):(\d+)/;

export function parseComment(ref: string): Comment {
  const [, work = ref, numbers = ''] = NUMBERED.exec(ref) ?? [];
  const on = ref.slice(ref.indexOf(' on ') + 4);
  // "Torah, Exodus" names the book last.
  const book = work
    .slice(work.indexOf(' on ') + 4)
    .split(', ')
    .at(-1)!;
  const at = VERSE.exec(numbers);
  return {
    work,
    place: at ? `${book} ${at[1]}:${at[2]}` : on,
    verse: at ? verseId(book, Number(at[1]), Number(at[2])) : null,
    url: sefariaUrl(work, numbers ? numbers.split(':') : []),
  };
}

/** A verse the commentator cites, and the comment citing it. */
export interface Citation {
  cited: TanakhIdentity & { id: string };
  comment: Comment;
}

/** One commentator's citations, from both ends: by the verse cited and by the verse commented on. */
export interface Citations {
  byCited: Map<string, Citation[]>;
  byComment: Map<string, Citation[]>;
}

/** Whether the verse cites or is cited, if only in its own comment or an introduction. */
export const hasLines = ({ byCited, byComment }: Citations, id: string) =>
  byCited.has(id) || byComment.has(id);

const push = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};

export const citationsOf = memoByValueAndKey(
  ({ counts }: ReferencesData, name: string): Citations => {
    const found: Citations = { byCited: new Map(), byComment: new Map() };
    for (const [book, chapters] of Object.entries(counts)) {
      for (const [chapter, verses] of Object.entries(chapters)) {
        for (const [verse, entry] of Object.entries(verses)) {
          const from = entry.citedBy?.[name]?.from;
          if (!from) continue;
          const place = { book, chapter: Number(chapter), verse: Number(verse) };
          const cited = { ...place, id: verseId(book, place.chapter, place.verse) };
          for (const ref of from) {
            const citation = { cited, comment: parseComment(ref) };
            push(found.byCited, cited.id, citation);
            if (citation.comment.verse) push(found.byComment, citation.comment.verse, citation);
          }
        }
      }
    }
    return found;
  },
);

/** A row of a list: a verse at the other end, and the works there that join it to the focused one. */
export interface Row {
  place: string;
  /** Null for a comment on no one verse, which has nowhere to travel to. */
  verse: string | null;
  works: { work: string; url: string }[];
}

/**
 * The verses at the other end of `citations`, in reading order, each with the works joining them;
 * the first comment of a work stands for the rest. Places on no verse come last.
 */
export function rowsOf(citations: readonly Citation[], end: 'cited' | 'comment'): Row[] {
  const { positions } = readingOrder();
  const known = (verse: string) => (positions.has(verse) ? verse : null);
  const rows = new Map<string, Row>();
  for (const { cited, comment } of citations) {
    const [place, verse] =
      end === 'cited'
        ? [`${cited.book} ${cited.chapter}:${cited.verse}`, cited.id]
        : [comment.place, comment.verse];
    let row = rows.get(place);
    if (!row) rows.set(place, (row = { place, verse: verse && known(verse), works: [] }));
    if (!row.works.some(({ work }) => work === comment.work)) {
      row.works.push({ work: comment.work, url: comment.url });
    }
  }
  const at = (row: Row) => (row.verse ? positions.get(row.verse)! : Infinity);
  return [...rows.values()].sort((a, b) => at(a) - at(b));
}
