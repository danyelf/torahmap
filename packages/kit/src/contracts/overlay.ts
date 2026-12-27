import type { GrownPointer, ItemColor, Picture, Pointer, SpatialItem } from '@torahmap/engine';
import type { TextLanguage } from '../controls/language.ts';
import type { UrlParamSpec, UrlParamValues } from '@torahmap/link';
import type { Credit } from '../text/credits.ts';
import type { Color, TextRange } from '@torahmap/utils';

/** The gray of a square left out. */
export const DIMMED_GRAY: Color = [0.18, 0.18, 0.18];

export type { UrlParamSpec, UrlParamValues } from '@torahmap/link';
export type { Credit } from '../text/credits.ts';

/** The overlay id that stands for none: the picker's first option, and what telemetry records. */
export const NO_OVERLAY = 'none';

/** The squares the reader has the pointer on and has pinned. */
export interface Focus<T> {
  hovered: SpatialItem<T> | null;
  pinned: SpatialItem<T> | null;
  /** The square the pinned one is compared with, under an overlay that compares squares. */
  compared?: SpatialItem<T> | null;
}

/** The comparison with the pinned square, for an overlay's panel. */
export interface PanelComparison<T> {
  compared: SpatialItem<T> | null;
  /** The compared square a click holds, which stays compared when the pointer leaves. */
  held: SpatialItem<T> | null;
  /** The pointer is on what stands for square `id` in the panel, or has left it. */
  hover(id: string | null): void;
  hold(id: string): void;
}

/** What an overlay draws: a null color is the square's base color. */
export type OverlayPicture = Pick<Picture<ItemColor | null>, 'colors' | 'standout' | 'halo'>;

/** What an overlay's picture and pointer hooks are given. */
export interface PictureArgs<T, S = unknown, D = unknown> {
  items: SpatialItem<T>[];
  settings: S;
  data: D;
  focus: Focus<T>;
}

// A change to an overlay's settings: the next settings, worked out from the current ones. Typed
// through a method so that its parameter is checked bivariantly, like the Overlay members below; as
// a plain function type, S would sit in both directions and no Overlay<T, SomeSettings> would be
// an Overlay.
export type SettingsUpdate<S> = {
  bivarianceHack(current: S): S;
}['bivarianceHack'];

/** Glides the camera to fit the squares `ids` name, as going to a place does. */
export type FitTo = (ids: readonly string[]) => void;

/** What an overlay can ask of the app from inside a popup. */
export interface PopupActions<S> {
  fitTo: FitTo;
  change(update: SettingsUpdate<S>): void;
  /** Keeps a file landing from redrawing the popup under a menu; the function returned lets go. */
  holdPopup(): () => void;
}

// Generic over T, a text's own fields on a square; over the settings type S,
// which each overlay defines for itself; and over the data type D, the files it
// reads. The app holds an overlay's settings and data and hands them to every
// member that depends on them; the overlay keeps neither.
//
// Code that handles any overlay sees S as unknown, and only ever hands an
// overlay settings that the same overlay produced. An Overlay<T, SearchSettings>
// counts as an Overlay only because the members are declared as methods, which
// TypeScript checks bivariantly. Declare a member as a function-typed property
// and overlays with different settings can no longer share one list.
//
// An overlay either has settings, and implements every member of
// OverlayWithSettings, or has none and implements none of them.
export type Overlay<T, S = unknown, D = unknown> = OverlayMembers<T, S, D> &
  (OverlayWithSettings<S> | OverlayWithoutSettings) &
  DataPart<D>;

// An overlay names its files exactly when it takes data. Code that handles any
// overlay sees D as unknown, and either kind.
type DataPart<D> = unknown extends D
  ? OverlayWithData<D> | OverlayWithoutData
  : [D] extends [void]
    ? OverlayWithoutData
    : OverlayWithData<D>;

// An overlay that reads files names each by its own short name, as a path under
// public/data/. The app loads every path once and hands the overlay D: each
// file's contents under its name. A file the overlay can work without is typed
// `T | null` in D and named with optional(). Whatever the overlay derives from
// its files it keeps per value of the file it is derived from.
interface OverlayWithData<D> {
  data: FileNames<D>;
  // Work out ahead of first use what the overlay derives from its data. The
  // app calls it when the browser is idle; a member called first works out the
  // same thing on demand, so this changes when the work happens, never the result.
  prebuild?(data: D): void;
}

/** A file its reader can work without: handed over as null until it is in, and never waited for. */
export interface OptionalFile {
  readonly optional: string;
}

export type FileNames<D> = { readonly [K in keyof D]: null extends D[K] ? OptionalFile : string };

// The app hands an overlay that names no files undefined wherever it hands data.
interface OverlayWithoutData {
  data?: never;
  prebuild?: never;
}

interface OverlayWithSettings<S> {
  // Settings to and from a shareable link. @torahmap/link reads and validates
  // the link against urlParams without knowing what the values mean, so
  // settingsFromUrl receives only declared keys, with declared defaults filled
  // in; an empty link gives the settings the overlay starts with. A value
  // settingsToUrl writes at its declared default stays out of the link.
  urlParams: readonly UrlParamSpec[];
  settingsFromUrl(params: UrlParamValues): S;
  settingsToUrl(settings: S): Record<string, string>;
}

// The app hands an overlay without settings undefined wherever it hands settings.
interface OverlayWithoutSettings {
  urlParams?: never;
  settingsFromUrl?: never;
  settingsToUrl?: never;
}

interface OverlayMembers<T, S, D> {
  id: string;
  name: string;

  // Shown under the overlay picker, and its first sentence on the button that
  // offers it while None is chosen (a test enforces one for search and per
  // registered overlay). Optional because internal overlays, such as the ones
  // the Talmud view composes, are never offered to a reader.
  description?: string;

  destroy?(): void;

  // What the overlay draws, one entry per item in each list, as the map and the story's blend
  // ask for it. `standout` and `halo` are for an overlay that lights only a few squares, as a
  // search match is lit. Only some overlays' pictures depend on the focus, and each decides
  // whether the hovered or the pinned square wins.
  pictureFor(args: PictureArgs<T, S, D>): OverlayPicture;

  // The link parameters of every picture the overlay shows with nothing hovered or pinned, for the
  // pictures link previews show, made when the site is built. Without it, one, at its defaults.
  linkPictures?(data: D): Record<string, string>[];

  // Short tapered lines from squares toward other squares, drawn over the map, and which of them
  // grow to halfway for the focus: pointersFor's list is the same for the same settings and data.
  pointersFor?(args: Omit<PictureArgs<T, S, D>, 'focus'>): Pointer[];
  grownPointersFor?(args: PictureArgs<T, S, D>): GrownPointer[];
  // While some are grown, the others dim, all but the ones at these places in the list.
  brightPointersFor?(args: PictureArgs<T, S, D>): number[];

  // The panel may be drawn without the overlay's data; then data is null.
  //
  // Draw the controls for `settings`. The app calls this again with the same
  // container after a change, so bring what is there up to date rather than
  // rebuilding it: a box being typed in must keep its focus.
  //
  // A control asks for a change by handing onChange a function from the current
  // settings to the next. The app applies each update exactly once, immediately,
  // to the settings it holds, so a control never needs, and must never keep, a
  // copy of them to write from.
  //
  // `travelTo` pins a square by id and brings it into view; `fitTo` brings a
  // set of squares into view without pinning any.
  renderControls?(
    container: HTMLElement,
    settings: S,
    onChange: (update: SettingsUpdate<S>) => void,
    data: D | null,
    travelTo: (id: string) => void,
    fitTo?: FitTo,
  ): void;
  renderLegend?(
    container: HTMLElement,
    settings: S,
    data: D | null,
    items?: SpatialItem<T>[],
  ): void;

  // Says in the panel what the overlay finds about the hovered or pinned square. The app calls
  // this again with the same container, so bring what is there up to date, and empty it when
  // there is nothing to say: a list the pointer is on must keep its place. What is there may be
  // another overlay's: the app empties the container only under an overlay that draws nothing
  // here. `travelTo` as for the controls; `compare` only under an overlay with comparesWith.
  renderFocus?(
    container: HTMLElement,
    hovered: SpatialItem<T> | null,
    pinned: SpatialItem<T> | null,
    settings: S,
    data: D,
    travelTo: (id: string) => void,
    compare?: PanelComparison<T>,
  ): void;

  // Whether `other` is compared with the pinned square rather than taking its place: the pointer
  // on it shows the two side by side, a click holds that, and a second click pins it.
  comparesWith?(pinned: SpatialItem<T>, other: SpatialItem<T>, settings: S, data: D): boolean;

  // The Hebrew of the pinned square and of the one compared with it, each marked for the pair.
  compareTexts?(
    pinned: SpatialItem<T>,
    compared: SpatialItem<T>,
    hebrew: [pinned: string, compared: string],
    settings: S,
    data: D,
  ): [pinned: DocumentFragment, compared: DocumentFragment];

  // What the panel's one-line summary shows after the overlay's name; colors
  // are CSS values. Absent, the line is the name alone.
  summary?(settings: S, data: D): OverlaySummary;

  getHoverInfo?(item: SpatialItem<T>, settings: S, data: D): string | null;

  // Declaring this marks an overlay's picture as depending on the hovered square:
  // the map recomputes it when it says so, and the story's blend does not
  // memoize it. True when moving the hover from `before` to `after` changes it.
  hoverChangesPicture?(
    before: SpatialItem<T> | null,
    after: SpatialItem<T> | null,
    settings: S,
    data: D,
  ): boolean;

  // The same for the pinned square.
  pinChangesPicture?(
    before: SpatialItem<T> | null,
    after: SpatialItem<T> | null,
    settings: S,
    data: D,
  ): boolean;

  // The settings once the reader pins `item`, so that what the overlay keeps
  // beside the pin follows it. Absent, pinning leaves the settings alone.
  settingsOnPin?(item: SpatialItem<T>, settings: S, data: D): S;

  // The same once the pointer comes to rest on `item`.
  settingsOnHover?(item: SpatialItem<T>, settings: S, data: D): S;

  renderSidebarInfo?(
    item: SpatialItem<T>,
    isPinned: boolean,
    settings: S,
    data: D,
    actions?: PopupActions<S>,
  ): HTMLElement | null;

  // Where the tool's words fall in an item's text, as highlightItemText would mark them.
  textMatches?(
    item: SpatialItem<T>,
    text: string,
    language: TextLanguage,
    settings: S,
    data: D,
  ): TextRange[];

  // Marks words by their place in the item's text, so it is handed the item as well as its text;
  // only inside `within`, when given.
  highlightItemText?(
    item: SpatialItem<T>,
    text: string,
    language: TextLanguage,
    settings: S,
    data: D,
    within?: readonly TextRange[],
  ): DocumentFragment;

  // The Sefaria `?with=` value this overlay wants an item's link to open to
  // (e.g. a chosen commentary category). Absent overlays get `with=all`.
  getSefariaConnectionParam?(item: SpatialItem<T>, settings: S, data: D): string | null;

  // Outside sources this overlay depends on, credited in the About & settings
  // panel. Omit when the overlay derives everything from already-credited text;
  // a test enforces this for everything else.
  credits?: readonly Credit[];
}

export interface OverlaySummary {
  /**
   * Words, each in its own color, as search shows its terms. `text` names the
   * term, as a story's square does; the legend shows `shown` in its place.
   */
  terms?: { text: string; color: string; shown?: string }[];
  detail?: string;
  /** Runs of squares: those in a run touch, and a gap parts one run from the next. */
  swatches?: readonly (readonly Swatch[])[];
  /** A continuous scale: its CSS gradient, between words for its low and high ends, and their colors. */
  strip?: {
    gradient: string;
    ends: [low: string, high: string];
    colors: [low: string, high: string];
  };
}

export interface Swatch {
  color: string;
  /** What a story's square, `{■ name}`, calls it. */
  name?: string;
  /** The legend writes the name beside the square. */
  showName?: boolean;
  glows?: boolean;
}

/** A run for each color, so that each square stands apart. */
export function apart(colors: readonly string[]): Swatch[][] {
  return colors.map((color) => [{ color }]);
}

/** A tool on the map, with the settings the app holds for it and its data. */
export interface ToolOnMap<T> {
  tool: Overlay<T>;
  settings: unknown;
  data: unknown;
}

/** What colors the map: the overlay and the search, each null while off. */
export interface Tools<T> {
  overlay: ToolOnMap<T> | null;
  search: ToolOnMap<T> | null;
}
