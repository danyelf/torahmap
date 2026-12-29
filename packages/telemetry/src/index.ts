// The one definition of which Analytics Engine column holds what; the queries
// in scripts/telemetry are checked against it by queries.test.ts. Columns are
// positional: index1 is the visit id for an event the page sends, or the
// event name for one the Worker writes on its own; the blobs start with
// COMMON_COLUMNS, then each event's own strings follow, and its numbers
// start at double1. Appending a field is safe; reordering one silently
// changes what old rows mean.

import type { LinkKind } from '@torahmap/link';

/** Who has the map, the story or the reader: what the mode column holds. */
export const DRIVER_KINDS = ['story', 'reader'] as const;
export type DriverKind = (typeof DRIVER_KINDS)[number];

const COMMON_COLUMNS = ['event', 'mode', 'country', 'device', 'host'] as const;
type CommonColumn = (typeof COMMON_COLUMNS)[number];
// Filled by the Worker wherever an event lists it; the page never sends it.
// Not common: appending to COMMON_COLUMNS would shift every event's fields.
type RequestColumn = 'browser';
export type RequestContext = Record<
  Exclude<CommonColumn, 'event' | 'mode'> | RequestColumn,
  string
>;

export const EVENTS = {
  // arrived_with is blank on views recorded before the column existed —
  // "not stated", unlike arrivedWith's own 'nothing' for a reload or Back/Forward.
  // visited is 'yes' once this browser has left the story or gone past its
  // first stop on an earlier visit (main.ts's rememberVisit), so a return by
  // someone who bounced off the first stop reads 'no'.
  page_view: {
    blobs: ['story_stop', 'referrer', 'story', 'arrived_with', 'visited', 'browser'],
    doubles: [],
  },
  // The welcome page. Not a page_view, since rows of that from torahmap.org are the Tanakh's map's,
  // which was there first.
  welcome_view: { blobs: ['referrer', 'browser'], doubles: [] },
  question_open: { blobs: ['question'], doubles: [] },
  story_stop: { blobs: ['stop_id', 'story'], doubles: ['stop_number', 'total_stops'] },
  story_exit: { blobs: ['stop_id', 'how', 'story'], doubles: ['stop_number'] },
  story_return: { blobs: ['stop_id', 'how', 'story'], doubles: [] },
  // A square's id is its link form, and its area the text's area(); a word's
  // id is its square's.
  view_settled: { blobs: ['area', 'section', 'zoom_band'], doubles: ['zoom'] },
  overlay_switch: { blobs: ['overlay', 'previous_overlay'], doubles: [] },
  // A reader picking or unpicking one of an overlay's names, such as an author, as it is shown.
  // typed is what the reader had typed when they chose a typed pick, empty otherwise.
  overlay_pick: { blobs: ['overlay', 'pick', 'how', 'typed'], doubles: [] },
  search_execute: { blobs: ['term', 'language', 'search_mode'], doubles: ['result_count'] },
  square_click: { blobs: ['id', 'area'], doubles: [] },
  // What was typed in Go to and pressed Enter on, or the search word whose offer was taken; the
  // place it read to and that place's area, both empty when it names no place. A place's pin is a
  // square_click too.
  go_to: { blobs: ['typed', 'ref', 'area'], doubles: [] },
  word_menu_open: { blobs: ['word', 'id', 'palette_full'], doubles: ['meanings'] },
  word_search: { blobs: ['word', 'choice', 'id'], doubles: [] },
  // The menu opening or closing; item is the menu item chosen as it closed, empty when it was
  // dismissed or is opening.
  menu: { blobs: ['state', 'item'], doubles: [] },
  // The link out of a square's popup: Sefaria, or on the VIS map the paper's page. Rows sent
  // before 2026-11-20 call it sefaria_open (see RETIRED_EVENTS), with the same columns.
  link_out: { blobs: ['id', 'area', 'overlay'], doubles: [] },
  // Sent each time the page is hidden or leaves, with the seconds it has been visible so far:
  // a visit's longest is its length, and 0 means it was never shown.
  visit_end: { blobs: [], doubles: ['visible_seconds'] },
  // A browser with WebGL 2 whose shaders fail to compile records an error from
  // 'main' instead: both show the same notice, but the causes differ.
  webgl_missing: { blobs: ['browser'], doubles: [] },
  error: { blobs: ['source', 'message', 'browser'], doubles: [] },
  link_preview: { blobs: ['fetcher', 'what'], doubles: [], by: 'worker' },
  worker_error: { blobs: ['source', 'message', 'browser'], doubles: [], by: 'worker' },
  // A stop share records overlay 'none': stop links carry no overlay (the stop
  // picks its own), so group share.overlay by view shares.
  share: {
    blobs: ['how', 'what', 'story', 'stop_id', 'overlay'],
    doubles: ['searching', 'pinned'],
  },
  // Milliseconds since navigation start, sent once every download has settled:
  // first_frame when the map first draws, from the structure alone; texts_in
  // when the text's timed file lands, 0 for a text that names none; search_ready when search's index and dictionary are
  // built, 0 if its files never arrived or it failed to build. texts_kbps is 0
  // where the browser did not report the download (a cached copy, or no
  // Resource Timing entry).
  load_timing: {
    blobs: ['connection'],
    doubles: ['first_frame', 'texts_in', 'search_ready', 'texts_kbps'],
  },
} as const satisfies Record<
  string,
  { blobs: readonly string[]; doubles: readonly string[]; by?: 'worker' }
>;

export type EventName = keyof typeof EVENTS;

/** Names an event had before, with the event that replaced each: old rows keep them. */
export const RETIRED_EVENTS: Record<string, EventName> = { sefaria_open: 'link_out' };

export type WorkerEvent = {
  [E in EventName]: (typeof EVENTS)[E] extends { by: 'worker' } ? E : never;
}[EventName];

/** Events only the Worker writes; toDataPoint refuses them from the page. */
const WORKER_EVENTS: ReadonlySet<EventName> = new Set(
  (Object.keys(EVENTS) as EventName[]).filter((e) => 'by' in EVENTS[e]),
);

/**
 * Where a page's event holds its place in the visit (1, 2, 3...): the last of Analytics Engine's
 * twenty number columns, so it sits in the same place for every event and clear of each event's own.
 */
const SEQUENCE_COLUMN = 20;

/** An event's columns in order: its strings from blob1, its numbers from double1. */
export function columns(event: EventName): { blobs: string[]; doubles: string[] } {
  const doubles: string[] = [...EVENTS[event].doubles];
  if (!WORKER_EVENTS.has(event)) {
    while (doubles.length < SEQUENCE_COLUMN - 1) doubles.push('');
    doubles.push('sequence');
  }
  return { blobs: [...COMMON_COLUMNS, ...EVENTS[event].blobs], doubles };
}
type Blobs<E extends EventName> = Exclude<(typeof EVENTS)[E]['blobs'][number], RequestColumn>;
type Doubles<E extends EventName> = (typeof EVENTS)[E]['doubles'][number];
// Columns narrower than a string, matched by column name in every event.
interface NarrowBlobs {
  arrived_with: LinkKind;
  what: LinkKind;
  source: ErrorSource;
}
export type EventFields<E extends EventName> = {
  [K in Blobs<E>]: K extends keyof NarrowBlobs ? NarrowBlobs[K] : string;
} & {
  [K in Doubles<E>]: number;
};

/** The body the page sends to /api/event. */
export interface EventPayload<E extends EventName = EventName> {
  event: E;
  visit: string;
  mode: DriverKind;
  /** This event's place in the visit, counting from 1, so their order is exact. */
  sequence: number;
  fields: EventFields<E>;
}

export interface DataPoint {
  indexes: string[];
  blobs: string[];
  doubles: number[];
}

export const MAX_BODY_BYTES = 2048;
export const MAX_BLOB_CHARS = 100;

/** The source column of error and worker_error; errors.sql groups by it. */
export type ErrorSource =
  'main' | 'layout' | 'loadFiles' | 'fileLanded' | 'uncaught' | 'unhandled_rejection' | 'linkPage';

export function errorMessage(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

function isEventName(name: unknown): name is EventName {
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(EVENTS, name);
}

function isMode(mode: unknown): mode is DriverKind {
  return (DRIVER_KINDS as readonly unknown[]).includes(mode);
}

/** The data point for a payload from the page, or null if it is not one we accept. */
export function toDataPoint(payload: unknown, context: RequestContext): DataPoint | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const { event, visit, mode, sequence, fields } = payload as {
    [K in keyof EventPayload]?: unknown;
  };
  if (!isEventName(event)) return null;
  if (WORKER_EVENTS.has(event)) return null;
  if (typeof visit !== 'string' || visit.length === 0 || visit.length > 64) return null;
  if (!isMode(mode)) return null;
  const given: Record<string, unknown> =
    typeof fields === 'object' && fields !== null ? (fields as Record<string, unknown>) : {};
  return dataPoint(
    event,
    visit,
    mode,
    context,
    given,
    typeof sequence === 'number' ? sequence : null,
  );
}

/**
 * A data point for an event the Worker observes on its own, with no page
 * visit to index by — the event name serves as the index instead. There is
 * no mode, since nothing is driving a story.
 */
export function workerDataPoint<E extends WorkerEvent>(
  event: E,
  fields: EventFields<E>,
  context: RequestContext,
): DataPoint {
  return dataPoint(event, event, '', context, fields);
}

function dataPoint(
  event: EventName,
  index: string,
  mode: string,
  context: RequestContext,
  given: Record<string, unknown>,
  sequence: number | null = null,
): DataPoint {
  const blob = (name: string) => {
    const value = given[name];
    return typeof value === 'string' ? value.slice(0, MAX_BLOB_CHARS) : '';
  };
  const double = (name: string) => {
    const value = given[name];
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  };

  const fromRequest: Record<string, string> = { event, mode, ...context };
  const { blobs, doubles } = columns(event);
  return {
    indexes: [index],
    blobs: blobs.map((name) => (name in fromRequest ? fromRequest[name] : blob(name))),
    // The sequence column and the zeros before it are written only for an event that has one.
    doubles: (sequence === null ? doubles.slice(0, EVENTS[event].doubles.length) : doubles).map(
      (name) => (name === 'sequence' ? (sequence ?? 0) : double(name)),
    ),
  };
}
