// What apps, search and the data files report: sent through whatever the running app installs,
// and dropped until it does.
import type { TextLanguage } from '../controls/language.ts';
import {
  errorMessage,
  MAX_BLOB_CHARS,
  type ErrorSource,
  type EventFields,
  type EventName,
} from '@torahmap/telemetry';

export interface Reporter {
  track<E extends EventName>(event: E, fields: EventFields<E>): void;
  error(source: ErrorSource, message: string): void;
}

let reporter: Reporter | null = null;

export function installReporter(installed: Reporter | null): void {
  reporter = installed;
}

function track<E extends EventName>(event: E, fields: EventFields<E>): void {
  reporter?.track(event, fields);
}

/** Logs an error the page handled, and reports it, after `context` if given. */
export function reportError(source: ErrorSource, error: unknown, context?: string): void {
  console.error(context ? `${source}: ${context}:` : `${source}:`, error);
  reporter?.error(source, context ? `${context}: ${errorMessage(error)}` : errorMessage(error));
}

/** How a reader changed an overlay's picks. */
export type PickHow = 'typed' | 'quick' | 'unpick';

export function trackOverlayPick(overlay: string, pick: string, how: PickHow, typed = ''): void {
  track('overlay_pick', { overlay, pick, how, typed: typed.slice(0, MAX_BLOB_CHARS) });
}

export function trackSearchExecute(
  term: string,
  language: TextLanguage,
  searchMode: string,
  resultCount: number,
): void {
  track('search_execute', {
    term: term.slice(0, 40),
    language,
    search_mode: searchMode,
    result_count: resultCount,
  });
}

export function trackWordMenuOpen(
  word: string,
  id: string,
  meanings: number,
  paletteFull: boolean,
): void {
  track('word_menu_open', { word, id, meanings, palette_full: paletteFull ? 'yes' : 'no' });
}

export function trackWordSearch(word: string, choice: string, id: string): void {
  track('word_search', { word, choice, id });
}
