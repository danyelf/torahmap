// Jastrow's entries: a short gloss each, and the spellings a named form is looked up by.

import { join } from 'node:path';
import { documents } from './bson.ts';
import { JASTROW, fold, isPointed, pointedFold, readings, spellingVariants } from './word-forms.ts';

const GLOSS_WORDS = 14;

const stripHtml = (s: string) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function definitions(senses: unknown): string[] {
  return ((senses ?? []) as { definition?: string; senses?: unknown }[]).flatMap((s) => [
    ...(s.definition ? [s.definition] : []),
    ...definitions(s.senses),
  ]);
}

/** Grammar notes Jastrow sets in italics with the English: "Part. pass.", "Pi.", "f.". */
const GRAMMAR = /^(?:[A-Za-z]{1,6}\.\s*)+$/;

/** Jastrow's English, which he sets in italics, from the first senses. */
function english(senses: unknown): string {
  const words: string[] = [];
  for (const d of definitions(senses)) {
    for (const [, i] of d.matchAll(/<i>(.*?)<\/i>/g)) {
      const text = stripHtml(i);
      if (text && !GRAMMAR.test(text)) words.push(...text.split(' '));
    }
    if (words.length >= GLOSS_WORDS) break;
  }
  return words.slice(0, GLOSS_WORDS).join(' ');
}

/** The entry an Aramaic or Hebrew entry is "same" as, from Jastrow's language note. */
const sameAs = (note: unknown) =>
  typeof note === 'string' ? /data-ref="Jastrow, (.+?) \d+"/.exec(note)?.[1] : undefined;

/** A headword without Jastrow's numbering ("אָמַר I", "שַׁל ²") or its mark for a doubtful form. */
export const bareHeadword = (w: string) =>
  w.replace(/[*]/g, '').replace(/\s+[IVX¹²³⁴⁵⁶⁷⁸⁹]+$/u, '');

export function loadJastrow(dump: string) {
  const gloss = new Map<string, string>();
  const raw = new Map<string, { own: string; language: string; same?: string }>();
  const twin = new Map<string, string>();
  const byPointed = new Map<string, Set<string>>();
  const byLetters = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, k: string, w: string) =>
    m.set(k, (m.get(k) ?? new Set()).add(w));
  for (const doc of documents(join(dump, 'lexicon_entry.bson'))) {
    if (doc.parent_lexicon !== JASTROW) continue;
    const w = doc.headword as string;
    const own = english((doc.content as { senses?: unknown } | undefined)?.senses);
    raw.set(w, {
      own,
      language: String(doc.language_code ?? '').trim(),
      same: sameAs(doc.language_reference),
    });
    const t = twinOf(doc, String(doc.language_code ?? '')) ?? pointerOf(doc);
    if (t) twin.set(w, t);
    for (const s of [w, ...((doc.alt_headwords ?? []) as string[])]) {
      if (typeof s !== 'string') continue;
      const bare = bareHeadword(s);
      if (isPointed(bare)) add(byPointed, pointedFold(bare), w);
      add(byLetters, fold(bare), w);
    }
  }
  for (const [w, r] of raw) {
    const same =
      r.same && `same as ${r.same}${raw.get(r.same)?.own ? ` (${raw.get(r.same)!.own})` : ''}`;
    gloss.set(w, [r.language && `[${r.language}]`, same, r.own].filter(Boolean).join(' '));
  }
  /**
   * Each entry's stand-in for search: an Aramaic entry counts as the Hebrew one it is the same word
   * as, and a bare cross-reference as the entry it points to.
   */
  const oneWord = (w: string) => {
    const t = twin.get(w);
    return t && raw.has(t) && !twin.has(t) ? t : w;
  };
  return { gloss, byPointed, byLetters, oneWord };
}

/** The entry a bare cross-reference points to: יָמִים, whose whole definition is "v. יוֹם". */
function pointerOf(doc: Record<string, unknown>): string | undefined {
  const senses = (doc.content as { senses?: { definition?: string }[] } | undefined)?.senses;
  if (senses?.length !== 1) return undefined;
  const m =
    /^\s*,?\s*v\.\s*<a [^>]*data-ref="Jastrow, (.+?) \d+"[^>]*>(?:(?!<\/a>).)*<\/a>\s*\.?\s*$/s.exec(
      senses[0].definition ?? '',
    );
  return m?.[1];
}

/**
 * The Hebrew entry an Aramaic one is the same word as: its language note names it ("ch. = h.",
 * "ch. same"), or its first sense reads "as" or "same as" it (אֲמַר, "as preced."). In a Hebrew
 * entry the note names a root instead (אָבַד, √אב), so only Aramaic entries are read.
 */
function twinOf(doc: Record<string, unknown>, language: string): string | undefined {
  if (!/\bch\b/.test(language)) return undefined;
  const ref = /data-ref="Jastrow, (.+?) \d+"/;
  const note = typeof doc.language_reference === 'string' ? doc.language_reference : '';
  if (note && !note.trim().startsWith('√')) return ref.exec(note)?.[1];
  const first = (doc.content as { senses?: { definition?: string }[] } | undefined)?.senses?.[0]
    ?.definition;
  const lead = first && /^\s*(?:\d\)\s*)?(?:same\s+)?as\s+<a [^>]*>/.exec(first);
  return lead ? ref.exec(lead[0])?.[1] : undefined;
}

/**
 * Forms Jastrow files where neither the lookup nor the short gloss would lead: בָּרוּךְ "blessed"
 * under the verb, the headword בָּרוּךְ being the neck of an animal; מִשּׁוּם "because of" deep
 * inside שׁוּם II.
 */
const FILED_UNDER = new Map(
  [
    ['בָּרוּךְ', 'בָּרַךְ'],
    ['מִשּׁוּם', 'שׁוּם II'],
  ].map(([form, h]) => [pointedFold(form), h]),
);

/** A folded vowelled form spelled with ו for its holam and qubuts, as Jastrow spells חוֹמֶר. */
const fullSpelling = (folded: string) =>
  folded.replace(/([א-ת][ׁׂ]?)ֹ/g, (m, l: string) => (l === 'ו' ? m : `${l}וֹ`)).replace(/ֻ/g, 'ו');

/**
 * Roots a form may be filed under: a causative verb without its ה and י (הֵבִיא → בוא,
 * הוֹלִיד → ילד) and a passive participle without its ו (בְּעוּלָה → בעל).
 */
function roots(letters: string): string[] {
  const out: string[] = [];
  if (letters.length >= 4 && letters[0] === 'ה') {
    let r = letters.slice(1);
    if (r.at(-2) === 'י') r = r.slice(0, -2) + r.at(-1);
    if (r.length === 2) out.push(`${r[0]}ו${r[1]}`);
    if (r[0] === 'ו') out.push(`י${r.slice(1)}`);
    out.push(r);
  }
  const stem = letters.length >= 5 && letters.endsWith('ה') ? letters.slice(0, -1) : letters;
  if (stem.length >= 4 && stem.at(-2) === 'ו') out.push(stem.slice(0, -2) + stem.at(-1));
  return out;
}

/**
 * The headwords a named dictionary form can be: by its vowels, as written or in full spelling,
 * else by its letters; when none finds one, by the form one ו or י away, by its root, and
 * last with its prefix letters off, the first that finds any. What those find is a guess, for
 * the model to confirm or turn down.
 */
export function lookUp(
  form: string,
  j: ReturnType<typeof loadJastrow>,
): { entries: string[]; guessed: boolean } {
  const filed = FILED_UNDER.get(pointedFold(form));
  if (filed) return { entries: [filed], guessed: false };
  const letters = fold(form);
  const tries: [Map<string, Set<string>>, string][] = [
    [j.byPointed, pointedFold(form)],
    [j.byPointed, fullSpelling(pointedFold(form))],
    [j.byLetters, letters],
    ...[...spellingVariants(letters), ...roots(letters), ...readings(letters).slice(1)].map(
      (l) => [j.byLetters, l] as [Map<string, Set<string>>, string],
    ),
  ];
  for (const [i, [map, key]] of tries.entries()) {
    const found = map.get(key);
    if (found?.size) return { entries: [...found], guessed: i > 2 };
  }
  return { entries: [], guessed: false };
}
