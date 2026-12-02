// The meanings of the open row's term, as checkboxes beneath its mode control,
// and what a collapsed row says about them.
import './meanings.css';
import { canAddTerm, type SearchTerm } from '@torahmap/search';
import type { Dictionary, LexemeLanguage } from './search.ts';
import { relatedMeanings, type Meaning } from './dictionary.ts';
import {
  addRelated,
  chosenAmong,
  chosenMeanings,
  isNarrowed,
  isSearched,
  meaningsOf,
  onlyMeaning,
  selectedKeys,
  toggleMeaning,
} from './meanings.ts';

type Edit = (change: (terms: SearchTerm[]) => SearchTerm[]) => void;

/** ETCBC's parts of speech, short enough to sit beside a gloss. */
const POS_LABELS: Record<string, string> = {
  subs: 'n.',
  nmpr: 'n.pr.',
  verb: 'v.',
  adjv: 'adj.',
  advb: 'adv.',
  intj: 'interj.',
  prep: 'prep.',
  prps: 'pron.',
  inrg: 'interrog.',
  prde: 'dem.',
  conj: 'conj.',
  nega: 'neg.',
  prin: 'interrog.pron.',
  art: 'art.',
};

/**
 * The tag beside a meaning: its part of speech, and its language when that
 * isn't Hebrew — otherwise-identical Hebrew and Aramaic readings would look
 * like duplicates (see the dictionary seam in search/dictionary.ts).
 */
function meaningTag(pos: string, language: LexemeLanguage): string {
  const posLabel = POS_LABELS[pos] ?? pos;
  return language === 'arc' ? `(aram., ${posLabel})` : `(${posLabel})`;
}

function buildMeaningRow(
  term: SearchTerm,
  meaning: Meaning,
  dictionary: Dictionary,
  edit: Edit,
): HTMLLabelElement {
  const row = document.createElement('label');
  row.className = 'meaning-row';

  const box = document.createElement('input');
  box.type = 'checkbox';
  box.addEventListener('change', () => {
    edit((terms) => toggleMeaning(dictionary, terms, term.id, meaning.keys));
  });
  row.appendChild(box);

  appendWord(row, meaning);

  // The legend's isolate gesture, on its own target so it is not competing
  // with the checkbox for what a click means.
  const only = document.createElement('button');
  only.className = 'meaning-only';
  only.type = 'button';
  only.textContent = 'only';
  only.title = `Show only ${meaning.gloss}`;
  only.addEventListener('click', (e) => {
    // The row is a label, so the click would otherwise reach the checkbox too.
    e.preventDefault();
    e.stopPropagation();
    edit((terms) => onlyMeaning(terms, term.id, meaning.keys));
  });
  row.appendChild(only);

  appendCount(row, meaning);
  return row;
}

/** A meaning's pointed form, part of speech and gloss. */
function appendWord(row: HTMLElement, meaning: Meaning): void {
  for (const [cls, text] of [
    ['meaning-form', meaning.form],
    ['meaning-tag', meaningTag(meaning.pos, meaning.language)],
    ['meaning-gloss', meaning.gloss],
  ] as const) {
    const span = document.createElement('span');
    span.className = cls;
    span.textContent = text;
    row.appendChild(span);
  }
}

function appendCount(row: HTMLElement, meaning: Meaning): void {
  const count = document.createElement('span');
  count.className = 'meaning-count';
  count.textContent = String(meaning.verseCount);
  row.appendChild(count);
}

/**
 * Which meanings the list shows — its structure, not which are ticked. The
 * boxes are then synced on every pass, so a refused toggle (unchecking the last
 * one) is put back rather than leaving the page disagreeing with the state.
 */
function meaningSignature(inMeaningsMode: boolean, rows: Meaning[]): string {
  if (!inMeaningsMode || rows.length < 2) return '';
  return rows.map((m) => m.keys[0]).join(',');
}

/** The open row's meanings, drawn into its body below the mode control. */
export function renderMeanings(
  body: HTMLElement,
  term: SearchTerm,
  inMeaningsMode: boolean,
  dictionary: Dictionary | null,
  edit: Edit,
): void {
  const rows = dictionary ? meaningsOf(dictionary, term) : [];
  const signature = meaningSignature(inMeaningsMode, rows);

  if (body.dataset.meanings !== signature) {
    body.dataset.meanings = signature;
    body.querySelector('.term-meanings')?.remove();

    if (signature && dictionary) {
      const list = document.createElement('div');
      list.className = 'term-meanings';
      for (const meaning of rows) {
        list.appendChild(buildMeaningRow(term, meaning, dictionary, edit));
      }
      body.insertBefore(list, body.querySelector('.term-related'));
    }
  }

  if (!signature) return;

  const chosen = chosenAmong(rows, term);
  const boxes = body.querySelectorAll<HTMLInputElement>('.meaning-row input');
  rows.forEach((meaning, i) => {
    const box = boxes[i];
    if (!box) return;
    box.checked = chosen.includes(meaning);
    // Locked with a class rather than the disabled attribute: a disabled
    // checkbox is drawn gray, so the one meaning still chosen would look like
    // the least chosen one.
    const locked = box.checked && chosen.length === 1;
    box.closest('.meaning-row')?.classList.toggle('locked', locked);
    box.title = locked ? 'The last meaning cannot be unchecked' : '';
  });
}

/**
 * The other words of the root, below the meanings: closed until the reader opens it, then a row
 * for each with "+ add", which puts it in the search as a term of its own.
 */
export function renderRelated(
  body: HTMLElement,
  term: SearchTerm,
  terms: readonly SearchTerm[],
  inMeaningsMode: boolean,
  dictionary: Dictionary | null,
  edit: Edit,
): void {
  const related =
    inMeaningsMode && dictionary ? relatedMeanings(dictionary, selectedKeys(dictionary, term)) : [];
  const signature = related.map((m) => m.keys[0]).join(',');

  if (body.dataset.related !== signature) {
    body.dataset.related = signature;
    const old = body.querySelector('.term-related');
    // Ticking a meaning can change the list; it stays open if it was.
    const open = old?.querySelector('.related-toggle')?.getAttribute('aria-expanded') === 'true';
    old?.remove();
    if (signature && dictionary)
      body.appendChild(buildRelated(term.id, related, open, dictionary, edit));
  }
  if (!signature || !dictionary) return;

  const full = !canAddTerm({ terms: [...terms] });
  body.querySelectorAll<HTMLButtonElement>('.related-add').forEach((button, i) => {
    const searched = isSearched(dictionary, terms, related[i]);
    button.textContent = searched ? 'added' : '+ add';
    button.disabled = searched || full;
    button.title = searched ? '' : full ? 'No colors left' : `Search for ${related[i].gloss} too`;
  });
}

function buildRelated(
  termId: string,
  related: Meaning[],
  open: boolean,
  dictionary: Dictionary,
  edit: Edit,
): HTMLElement {
  const section = document.createElement('div');
  section.className = 'term-related';

  const list = document.createElement('div');
  list.className = 'related-list';
  list.id = `related-${termId}`;
  list.hidden = !open;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'related-toggle';
  toggle.textContent = `Same root: ${related.length} ${related.length === 1 ? 'word' : 'words'}`;
  toggle.setAttribute('aria-controls', list.id);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.addEventListener('click', () => {
    list.hidden = !list.hidden;
    toggle.setAttribute('aria-expanded', String(!list.hidden));
    // On a phone the list opens below the sheet's edge.
    if (!list.hidden) list.scrollIntoView?.({ block: 'nearest' });
  });

  for (const meaning of related) {
    const row = document.createElement('div');
    row.className = 'related-row';
    appendWord(row, meaning);
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'related-add';
    add.addEventListener('click', () => edit((terms) => addRelated(dictionary, terms, meaning)));
    row.appendChild(add);
    appendCount(row, meaning);
    list.appendChild(row);
  }

  section.append(toggle, list);
  return section;
}

/**
 * What a collapsed row in meanings mode says after the mode: how many meanings
 * it searches, or which ones it was narrowed to.
 *
 * Only a word with at least two meanings has anything to report. One meaning
 * is not a choice, and a word the dictionary does not know has none at all —
 * both of those are the rows that show no checkboxes either. Saying how many
 * there are rather than leaving the mode bare: meanings over a word with four
 * readings is searching for all four, and a row that said only "meanings" gave
 * no sign of it.
 */
export function meaningSummary(dictionary: Dictionary, term: SearchTerm): string | null {
  const rows = meaningsOf(dictionary, term);
  if (rows.length < 2) return null;
  if (!isNarrowed(dictionary, term)) return `all ${rows.length} meanings`;

  const chosen = chosenAmong(rows, term)
    .map((m) => m.gloss)
    .join(', ');
  return chosen || null;
}

/** More chosen forms than this are counted, not listed. */
const FORMS_SHOWN = 2;

/** Unicode's first-strong isolate and its end: the Hebrew between them cannot reorder what is around it. */
const ISOLATE = '\u2068';
const END_ISOLATE = '\u2069';

/** The forms of the meanings a term is narrowed to, for the search's summary; null while it is not narrowed. */
export function narrowedForms(dictionary: Dictionary, term: SearchTerm): string | null {
  if (!isNarrowed(dictionary, term)) return null;
  const forms = [...new Set(chosenMeanings(dictionary, term).map((m) => m.form))];
  const listed = forms.slice(0, FORMS_SHOWN).map((form) => ISOLATE + form + END_ISOLATE);
  const more = forms.length - listed.length;
  return listed.join(' | ') + (more > 0 ? ` +${more}` : '');
}
